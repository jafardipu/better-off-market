"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/utils";

export const PROPERTY_TYPES = [
  "Residential",
  "Multi-Family",
  "Commercial",
  "Land",
];

interface PropertyTypeSelectorProps {
  selectedTypes: string[];
  onTypesChange: (types: string[]) => void;
  className?: string;
}

export function PropertyTypeSelector({
  selectedTypes,
  onTypesChange,
  className,
}: PropertyTypeSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [tempSelected, setTempSelected] = useState<string[]>(selectedTypes);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Closing the dropdown in any way (Apply, the toggle, a click outside) keeps
  // the ticked types. They used to be kept only on Apply, so a click outside
  // silently dropped them and the box stayed empty.
  const latest = useRef({ isOpen, tempSelected, onTypesChange });
  useEffect(() => {
    latest.current = { isOpen, tempSelected, onTypesChange };
  });

  const open = () => {
    setTempSelected(selectedTypes);
    setIsOpen(true);
  };
  const closeAndApply = useCallback(() => {
    const { isOpen: wasOpen, tempSelected: picked } = latest.current;
    if (!wasOpen) return;
    latest.current.onTypesChange(picked);
    setIsOpen(false);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        closeAndApply();
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [closeAndApply]);

  const handleApply = closeAndApply;

  const isAnyType =
    selectedTypes.length > 0 &&
    PROPERTY_TYPES.every((type) => selectedTypes.includes(type));

  const handleClearAll = () => {
    setTempSelected([]);
  };

  const removeType = (type: string) => {
    const updated = selectedTypes.filter((t) => t !== type);
    onTypesChange(updated);
    setTempSelected(updated);
  };

  return (
    <div className="relative w-full" ref={dropdownRef}>
      {/* Selected Types Display */}
      <button
        type="button"
        onClick={() => (isOpen ? closeAndApply() : open())}
        className={cn(
          "w-full px-5 py-2.5 rounded-full bg-white text-gray-700 border border-gray-300 flex items-center justify-between hover:border-gray-400 transition-colors ",
          className,
        )}
      >
        <div className="flex items-center gap-2 overflow-x-auto">
          {selectedTypes.length === 0 ? (
            <span className="text-gray-400 text-sm lg:text-base line-clamp-1">
              Select property type...
            </span>
          ) : isAnyType ? (
            <span className="inline-flex items-center gap-1 bg-[#E0EEFF] border border-[#00214C29] px-3 py-1 rounded-full text-sm whitespace-nowrap">
              Any Type
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTypesChange([]);
                  setTempSelected([]);
                }}
                className="text-[#BA1A1A] hover:text-[#ff0909] cursor-pointer"
                aria-label="Clear property types"
              >
                <X size={14} />
              </button>
            </span>
          ) : (
            selectedTypes.map((type) => (
              <span
                key={type}
                className="inline-flex  items-center gap-1 bg-[#E0EEFF] border border-[#00214C29] px-3 py-1 rounded-full text-sm "
              >
                {type}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeType(type);
                  }}
                  className="text-[#BA1A1A] hover:text-[#ff0909] cursor-pointer"
                >
                  <X size={14} />
                </button>
              </span>
            ))
          )}
        </div>
        <ChevronDown
          size={20}
          color="#6B7280"
          className={cn("transition-transform", isOpen ? "rotate-180" : "")}
        />
      </button>

      {/* Dropdown Modal */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-300 rounded-lg shadow-lg z-50">
          {/* Any Type Option */}
          <div className="mb-3 pb-1 p-5">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={PROPERTY_TYPES.every((type) =>
                  tempSelected.includes(type),
                )}
                onChange={(e) => {
                  if (e.target.checked) {
                    setTempSelected(PROPERTY_TYPES);
                  } else {
                    setTempSelected([]);
                  }
                }}
                className="w-4 h-4 rounded cursor-pointer accent-primary-color"
              />
              <span className="text-sm text-primary-black">Any Type</span>
            </label>
          </div>

          {/* Property Types */}
          <div className="space-y-2 mb-3 max-h-80 overflow-y-auto px-5">
            {PROPERTY_TYPES.map((type) => (
              <label
                key={type}
                className="flex items-center gap-2.5 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={tempSelected.includes(type)}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setTempSelected((prev) => [...prev, type]);
                    } else {
                      setTempSelected((prev) => prev.filter((t) => t !== type));
                    }
                  }}
                  className="w-4 h-4 rounded cursor-pointer accent-primary-color"
                />
                <span className="text-primary-black text-sm">{type}</span>
              </label>
            ))}
          </div>

          {/* Actions */}
          <div className="flex justify-between items-center border-t border-[#E0E3E5] bg-[#F2F4F6] p-3.5">
            <button
              type="button"
              onClick={handleClearAll}
              className="text-primary-color hover:text-blue-800 font-medium text-sm cursor-pointer"
            >
              Clear All
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-6 py-1.5 bg-primary-color text-white rounded-md font-medium hover:bg-blue-900 transition-colors cursor-pointer"
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}