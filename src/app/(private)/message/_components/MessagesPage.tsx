"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { formatDistanceToNowStrict } from "date-fns";
import { useSelector } from "react-redux";
import { MessageCirclePlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSocket } from "@/context/SocketContextApi";
import { selectUser } from "@/redux/features/authSlice";
import ConversationSidebar from "./ConversationSidebar";
import ChatHeader from "./ChatHeader";
import ChatMessages from "./ChatMessages";
import MessageInput from "./MessageInput";

import type {
  ChatContact,
  ChatListItem,
  ChatMessage,
  Conversation,
  MessagePropertyInfo,
  SelectedUser,
} from "./types";
import { initialsFromName } from "./Chatfileutils";
import { toast } from "sonner";
import { useGetUserByIdQuery } from "@/redux/api/profileApi";
import { useFileUploadMutation } from "@/redux/api/uploadApi";
import LoadError from "./LoadError";
import {
  CHAT_LIST_LIMIT,
  SOCKET_ACK_TIMEOUT_MS,
  type SocketAck,
} from "./chatSocket";

type RawMessage = Record<string, unknown> & {
  sender?: string;
  receiver?: string;
};
/** "message" event payload; `userId` is the other participant (newer backend). */
type MessagePageResponse = { data?: unknown; userId?: string };

/** Messages from `{ data: [...] }`, or the older `{ data: { data: [...] } }`. */
function extractMessages(res: MessagePageResponse | undefined): RawMessage[] {
  const outer = res?.data;
  if (Array.isArray(outer)) return outer;
  const inner = (outer as { data?: unknown } | null | undefined)?.data;
  return Array.isArray(inner) ? inner : [];
}

function normalizePropertyInfo(raw: any): MessagePropertyInfo | undefined {
  const info = raw?.propertyInfo;
  if (!info?._id || !info?.address) return undefined;
  return {
    _id: String(info._id),
    address: String(info.address),
    ...(info.image ? { image: String(info.image) } : {}),
  };
}

function normalizeMessage(raw: any): ChatMessage {
  return {
    _id: raw._id,
    sender: raw.sender,
    text: raw.text ?? "",
    imageUrl: raw.imageUrl,
    propertyInfo: normalizePropertyInfo(raw),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    seen: raw.seen,
    chat: raw.chat,
    receiver: raw.receiver,
  };
}

// ── Local (optimistic) messages ─────────────────────────────────────────
// A sent message shows at once with a temporary id. The send's ack returns
// the saved message, which replaces exactly that entry. The
// "new-message::<chatId>" echo can arrive before or after the ack, or not at
// all (a new conversation has no chatId yet), so it is matched by id or by
// content, never by position: position matching let one message's echo
// overwrite another's bubble.
const LOCAL_ID_PREFIX = "tmp_";

const isLocalMessage = (m: ChatMessage) => m._id.startsWith(LOCAL_ID_PREFIX);

const sameContent = (a: ChatMessage, b: ChatMessage) =>
  a.text === b.text &&
  (a.imageUrl ?? []).join("|") === (b.imageUrl ?? []).join("|");

/** The saved message, keeping the local property image if the server dropped it. */
function confirmedFrom(real: ChatMessage, local: ChatMessage): ChatMessage {
  if (!real.propertyInfo) return { ...real, propertyInfo: local.propertyInfo };
  return {
    ...real,
    propertyInfo: {
      ...local.propertyInfo,
      ...real.propertyInfo,
      image: real.propertyInfo.image || local.propertyInfo?.image,
    },
  };
}

/** Swap the local entry `localId` for the saved message from the send's ack. */
function confirmLocal(
  prev: ChatMessage[],
  localId: string,
  real: ChatMessage,
): ChatMessage[] {
  // The echo already put the saved message in the list.
  if (prev.some((m) => m._id === real._id)) {
    return prev.filter((m) => m._id !== localId);
  }
  return prev.map((m) => (m._id === localId ? confirmedFrom(real, m) : m));
}

/** Add a message pushed by the server, replacing our own local copy of it. */
function addIncoming(
  prev: ChatMessage[],
  real: ChatMessage,
  userId?: string,
): ChatMessage[] {
  if (prev.some((m) => m._id === real._id)) return prev;
  if (real.sender === userId) {
    const local = prev.find((m) => isLocalMessage(m) && sameContent(m, real));
    if (local) {
      return prev.map((m) => (m === local ? confirmedFrom(real, m) : m));
    }
  }
  return [...prev, real];
}

/**
 * A freshly loaded page plus local messages still waiting for the server.
 * A local one is dropped once the page already holds its saved copy.
 */
function withUnconfirmed(
  fetched: ChatMessage[],
  prev: ChatMessage[],
  otherUserId: string,
): ChatMessage[] {
  const unconfirmed = prev.filter(
    (local) =>
      isLocalMessage(local) &&
      local.receiver === otherUserId &&
      !fetched.some(
        (m) =>
          m.sender === local.sender &&
          sameContent(m, local) &&
          Math.abs(Date.parse(m.createdAt) - Date.parse(local.createdAt)) <
            2 * 60_000,
      ),
  );
  return [...fetched, ...unconfirmed];
}

function toConversation(item: ChatListItem, userId?: string): Conversation {
  const other = item.chat.participants[0];
  const unread =
    !item.message?.seen &&
    item.message?.sender !== userId &&
    Boolean(item.message);

  return {
    id: item.chat._id,
    name: other?.name ?? "Unknown",
    initials: initialsFromName(other?.name),
    online: false, 
    timestamp: item.message?.createdAt
      ? formatDistanceToNowStrict(new Date(item.message.createdAt), {
          addSuffix: true,
        })
      : "",
    lastMessage:
      item.message?.text ||
      (item.message?.imageUrl?.length ? "Sent an attachment" : ""),
    unread,
    profile: other?.profile,
  };
}

export default function MessagesContainer() {
  const { socket, socketLoading } = useSocket();
  const userId = useSelector(selectUser)?.userId;
  const [fileUploadFn] = useFileUploadMutation();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [chatListLoading, setChatListLoading] = useState(false);
  const [chatListError, setChatListError] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState(false);
  const [isMsgSendLoading, setIsMsgSendLoading] = useState(false);

  const [chatList, setChatList] = useState<ChatListItem[]>([]);
  const [chatId, setChatId] = useState<string>("");
  const [activeUsers, setActiveUsers] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isReceiverTyping, setIsReceiverTyping] = useState(false);

  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [selectedUserId, setSelectedUserIdState] = useState<string | null>(
    () => searchParams.get("user"),
  );
  // Read by send acks, which can arrive after the user switched conversations.
  const selectedUserIdRef = useRef(selectedUserId);
  useEffect(() => {
    selectedUserIdRef.current = selectedUserId;
  }, [selectedUserId]);

  useEffect(() => {
    setSelectedUserIdState(searchParams.get("user"));
  }, [searchParams]);

  const setSelectedUserId = useCallback(
    (id: string | null) => {
      
      setSelectedUserIdState(id);

      const params = new URLSearchParams(searchParams.toString());
      params.delete("property");
      params.delete("address");
      params.delete("image");
      if (id) {
        params.set("user", id);
      } else {
        params.delete("user");
      }
      const query = params.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams],
  );

  const chatListMatch = useMemo(() => {
    if (!selectedUserId) return null;
    const item = chatList.find(
      (c) => c.chat.participants[0]?._id === selectedUserId,
    );
    if (!item) return null;
    const other = item.chat.participants[0];
    return { ...other, chatId: item.chat._id } as SelectedUser;
  }, [chatList, selectedUserId]);

  const propertyId = searchParams.get("property");
  const propertyAddress = searchParams.get("address");
  const propertyImage = searchParams.get("image");
  const propertyInfo: MessagePropertyInfo | null =
    propertyId && propertyAddress
      ? {
          _id: propertyId,
          address: propertyAddress,
          ...(propertyImage ? { image: propertyImage } : {}),
        }
      : null;

  const clearPropertyReference = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("property");
    params.delete("address");
    params.delete("image");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [router, pathname, searchParams]);

  const { data: userRes, isLoading: isUserLoading } = useGetUserByIdQuery(
    selectedUserId,
    { skip: !selectedUserId || Boolean(chatListMatch) },
  );

  const selectedUser: SelectedUser | null = chatListMatch
    ? chatListMatch
    : selectedUserId && userRes?.data
      ? (userRes.data as SelectedUser)
      : null;

  // ── Chat list ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !userId) return;
    let active = true;
    let pending = false;

    const showChatList = (res?: { chats?: ChatListItem[] }) => {
      pending = false;
      setChatList(res?.chats ?? []);
      setChatListLoading(false);
      setChatListError(false);
    };

    // Read the list from the ack: it always comes back to this socket. The
    // "chat_list" event goes to whichever socket the server last stored for
    // this user, so with two tabs or after a reconnect it may never arrive.
    const fetchChatList = () => {
      pending = true;
      setChatListLoading(true);
      setChatListError(false);
      socket
        .timeout(SOCKET_ACK_TIMEOUT_MS)
        .emit(
          "my_chat_list",
          { page: 1, limit: CHAT_LIST_LIMIT },
          (err: Error | null, res?: SocketAck<{ chats?: ChatListItem[] }>) => {
            if (!active || !pending) return;
            if (err || !res?.success) {
              pending = false;
              setChatListLoading(false);
              setChatListError(true);
              return;
            }
            showChatList(res.data);
          },
        );
    };

    // Server pushes after a new message or "seen".
    socket.on("chat_list", showChatList);
    if (socket.connected) fetchChatList();
    socket.on("connect", fetchChatList);

    return () => {
      active = false;
      socket.off("chat_list", showChatList);
      socket.off("connect", fetchChatList);
    };
  }, [socket, userId]);

  // ── Online users ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !userId) return;
    const handleOnlineUsers = (res: string[]) => setActiveUsers(res);
    socket.on("onlineUser", handleOnlineUsers);
    return () => {
      socket.off("onlineUser", handleOnlineUsers);
    };
  }, [socket, userId]);

  // ── Messages for the active conversation ──────────────────────────────
  // Keyed on the id from the URL, so loading starts at once instead of
  // waiting for the chat list or the user lookup. "seen" is sent by the
  // chatId effect below once the chat is known.
  useEffect(() => {
    if (!socket || !userId || !selectedUserId) return;
    let active = true;
    let pending = false;

    const showMessages = (res?: MessagePageResponse) => {
      const raw = extractMessages(res);
      // Ignore a late reply for a conversation the user has already left.
      if (res?.userId && res.userId !== selectedUserId) return;
      const first = raw[0];
      if (
        first &&
        first.sender !== selectedUserId &&
        first.receiver !== selectedUserId
      ) {
        return;
      }
      pending = false;
      // Keep messages still being sent; a reload must not drop them.
      setMessages((prev) =>
        withUnconfirmed(raw.map(normalizeMessage), prev, selectedUserId),
      );
      setMessagesLoading(false);
      setMessagesError(false);
    };

    const fetchMessages = () => {
      pending = true;
      setMessagesLoading(true);
      setMessagesError(false);
      socket.timeout(SOCKET_ACK_TIMEOUT_MS).emit(
        "message_page",
        { userId: selectedUserId, page: 1, limit: 9999 },
        (err: Error | null, res?: SocketAck<MessagePageResponse>) => {
          // Already shown via the "message" event, or the user moved on.
          if (!active || !pending) return;
          if (err || res?.success === false) {
            pending = false;
            setMessagesLoading(false);
            setMessagesError(true);
            return;
          }
          // Once the backend returns the page in the ack as well.
          if (res?.data) showMessages(res.data);
        },
      );
    };

    socket.on("message", showMessages);
    if (socket.connected) fetchMessages();
    socket.on("connect", fetchMessages);

    return () => {
      active = false;
      socket.off("message", showMessages);
      socket.off("connect", fetchMessages);
    };
  }, [socket, userId, selectedUserId]);

  // Reconnecting registers this tab with the server again; the "connect"
  // listeners above then refetch.
  const retryLoad = useCallback(() => {
    if (!socket) return;
    if (socket.connected) socket.disconnect().connect();
    else socket.connect();
  }, [socket]);

  // ── Set chatId when selectedUser changes ───────────────────────────────
  // Also re-runs on a switch between two people with no chat yet, so a
  // chatId taken from a send ack doesn't carry over to the next person.
  useEffect(() => {
    setChatId(selectedUser?.chatId ?? "");
  }, [selectedUser?.chatId, selectedUserId]);

  // ── Real-time new message ───────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !chatId) return;
    const event = `new-message::${chatId}`;

    const handleNewMessage = (res: any) => {
      const normalized = normalizeMessage(res);
      setMessages((prev) => addIncoming(prev, normalized, userId));

      setIsMsgSendLoading(false);
      socket.emit("seen", { chatId });
    };

    socket.on(event, handleNewMessage);
    return () => {
      socket.off(event, handleNewMessage);
    };
  }, [socket, chatId, userId]);

  // ── Typing indicator ────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !chatId) return;

    const handleTyping = (res: { userId: string; isTyping: boolean }) => {
      if (res.userId !== userId) {
        setIsReceiverTyping(res.isTyping);
        if (res.isTyping) {
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = setTimeout(
            () => setIsReceiverTyping(false),
            4000,
          );
        }
      }
    };

    socket.on(`typing::${chatId}`, handleTyping);
    return () => {
      socket.off(`typing::${chatId}`, handleTyping);
    };
  }, [socket, chatId, userId]);

  // ── Mark seen when chatId changes ──────────────────────────────────────
  useEffect(() => {
    if (socket && userId && chatId) socket.emit("seen", { chatId });
  }, [chatId, socket, userId]);

  const handleTyping = useCallback(() => {
    if (!socket || !chatId) return;
    socket.emit("typing", { chatId, isTyping: true });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("typing", { chatId, isTyping: false });
    }, 2000);
  }, [socket, chatId]);

  // ── Send message ─────────────────────────────────────────────────────
  // Sends a local message and settles it from the ack: the saved message
  // replaces it, or it is marked "failed" with a Retry button.
  const emitSend = useCallback(
    (local: ChatMessage) => {
      if (!socket || !local.receiver) return;
      socket.timeout(SOCKET_ACK_TIMEOUT_MS).emit(
        "send_message",
        {
          receiver: local.receiver,
          text: local.text,
          imageUrl: local.imageUrl ?? [],
          ...(local.propertyInfo ? { propertyInfo: local.propertyInfo } : {}),
        },
        (err: Error | null, res?: SocketAck<RawMessage>) => {
          if (err || !res?.success || !res.data) {
            setMessages((prev) =>
              prev.map((m) =>
                m._id === local._id
                  ? { ...m, _isPending: false, _status: "failed" }
                  : m,
              ),
            );
            return;
          }
          const saved = normalizeMessage(res.data);
          setMessages((prev) => confirmLocal(prev, local._id, saved));
          // A first message creates the chat; listen for its messages now
          // rather than waiting for the chat list to arrive.
          if (saved.chat && local.receiver === selectedUserIdRef.current) {
            setChatId((current) => current || String(saved.chat));
          }
        },
      );
    },
    [socket],
  );

  const handleRetry = useCallback(
    (messageId: string) => {
      const local = messages.find((m) => m._id === messageId);
      if (!local) return;
      setMessages((prev) =>
        prev.map((m) =>
          m._id === messageId
            ? { ...m, _isPending: true, _status: "sending" }
            : m,
        ),
      );
      emitSend(local);
    },
    [messages, emitSend],
  );

  const handleSend = async (content: string, files?: File[]) => {
    if (!socket || !userId || !selectedUser?._id) return;
    setIsMsgSendLoading(true);

    let imageUrl: string[] = [];

    try {
      if (files?.length) {
        const formData = new FormData();
        files.forEach((file) => formData.append("images", file));
        const res = await fileUploadFn(formData).unwrap();
        imageUrl = res?.data?.map((img: { url: string }) => img.url) ?? [];
      }

      const local: ChatMessage = {
        _id: `${LOCAL_ID_PREFIX}${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        sender: userId,
        receiver: selectedUser._id,
        text: content,
        imageUrl,
        propertyInfo,
        createdAt: new Date().toISOString(),
        _isPending: true,
        _status: "sending",
      };

      setMessages((prev) => [...prev, local]);
      emitSend(local);

      if (propertyInfo) clearPropertyReference();

      setIsMsgSendLoading(false);
    } catch (error: any) {
      toast.error(error?.data?.message);
      setIsMsgSendLoading(false);
    }
  };

  // ── Derived view data ───────────────────────────────────────────────────
  const conversations: Conversation[] = useMemo(
    () =>
      chatList.map((item) => {
        const base = toConversation(item, userId);
        const other = item.chat.participants[0];
        return {
          ...base,
          online: other ? activeUsers.includes(other._id) : false,
        };
      }),
    [chatList, activeUsers, userId],
  );

  const activeContact: ChatContact | null = selectedUser
    ? {
        _id: selectedUser._id,
        name: selectedUser.name,
        initials: initialsFromName(selectedUser.name),
        profile: selectedUser.profile,
        online: activeUsers.includes(selectedUser._id),
      }
    : null;

  const handleSelectConversation = (id: string) => {
    const item = chatList.find((c) => c.chat._id === id);
    const other = item?.chat.participants[0];
    if (other) {
      setSelectedUserId(other._id);
    }
  };

  const handleBack = () => {
    setSelectedUserId(null);
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] bg-white rounded-xl overflow-hidden">
      <ConversationSidebar
        conversations={conversations}
        activeId={chatId || null}
        onSelect={handleSelectConversation}
        loading={chatListLoading}
        error={chatListError}
        onRetry={retryLoad}
        retrying={socketLoading}
        className={cn(
          "w-full md:w-75 lg:w-85 border-r border-primary-border-color shrink-0",
          selectedUserId && "hidden md:flex",
        )}
      />

      <div
        className={cn(
          "flex-1 min-w-0 flex-col",
          selectedUserId ? "flex" : "hidden md:flex",
        )}
      >
        {activeContact ? (
          <>
            <ChatHeader contact={activeContact} onBack={handleBack} />
            {messagesError ? (
              <LoadError
                className="flex-1"
                message="We couldn't load this conversation."
                onRetry={retryLoad}
                busy={socketLoading}
              />
            ) : (
              <ChatMessages
                messages={messages}
                userId={userId}
                selectedUser={selectedUser as SelectedUser}
                loading={messagesLoading}
                isReceiverTyping={isReceiverTyping}
                onRetry={handleRetry}
              />
            )}
            <MessageInput
              onSend={handleSend}
              onTyping={handleTyping}
              disabled={isMsgSendLoading}
              propertyInfo={propertyInfo}
              onClearProperty={clearPropertyReference}
            />
          </>
        ) : selectedUserId && isUserLoading ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
            Loading conversation...
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-sm text-slate-400">
            <MessageCirclePlus className="size-6" />
            Select a conversation
          </div>
        )}
      </div>
    </div>
  );
}