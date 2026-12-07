import { baseApi } from "./baseApi";

export interface ISubscription {
  email: string;
  firstName?: string;
  counties: string[];
  propertyTypes: string[];
}

const getInTouchApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Subscribe. The backend updates the existing subscription when the
    // email is already subscribed, then sends the confirmation email.
    createGetInTouch: builder.mutation({
      query: (data) => ({
        url: "/get-in-touch",
        method: "POST",
        body: data,
      }),
    }),

    // Manage-preferences page: the token comes from the link in the
    // confirmation / alert emails, so no login is needed.
    getSubscriptionByToken: builder.query<{ data: ISubscription }, string>({
      query: (token) => ({
        url: `/get-in-touch/manage/${encodeURIComponent(token)}`,
        method: "GET",
      }),
    }),
    updateSubscriptionByToken: builder.mutation<
      { data: ISubscription },
      { token: string; data: Omit<ISubscription, "email"> }
    >({
      query: ({ token, data }) => ({
        url: `/get-in-touch/manage/${encodeURIComponent(token)}`,
        method: "PATCH",
        body: data,
      }),
    }),
    unsubscribeByToken: builder.mutation<unknown, string>({
      query: (token) => ({
        url: `/get-in-touch/manage/${encodeURIComponent(token)}`,
        method: "DELETE",
      }),
    }),
  }),
});

export const {
  useCreateGetInTouchMutation,
  useGetSubscriptionByTokenQuery,
  useUpdateSubscriptionByTokenMutation,
  useUnsubscribeByTokenMutation,
} = getInTouchApi;
