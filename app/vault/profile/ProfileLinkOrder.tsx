import { useState } from "react";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { profileLinkItems, type ProfileLink } from "@/lib/profileLinks";

export default function ProfileLinkOrder({ links, disabled, onChange }: {
  links: ProfileLink[];
  disabled: boolean;
  onChange: (links: ProfileLink[]) => void;
}) {
  const [announcement, setAnnouncement] = useState("");
  const items = profileLinkItems(links);

  function move(from: number, to: number) {
    if (disabled || from === to || to < 0 || to >= links.length) return;
    const next = [...links];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
    setAnnouncement(`${items[from].label} moved to position ${to + 1} of ${links.length}.`);
  }

  return (
    <DragDropContext onDragEnd={({ source, destination }) => {
      if (destination) move(source.index, destination.index);
    }}>
      <Droppable droppableId="profile-links">
        {(list) => (
          <ul ref={list.innerRef} {...list.droppableProps} aria-label="Link order">
            {items.map(({ href, label, description }, index) => (
              <Draggable key={href} draggableId={href} index={index} isDragDisabled={disabled}>
                {(row, state) => (
                  <li
                    ref={row.innerRef}
                    {...row.draggableProps}
                    className={`flex items-center rounded-md bg-surface-raised ${state.isDragging ? "shadow-lg ring-1 ring-accent-line" : ""}`}
                  >
                    <div
                      {...row.dragHandleProps}
                      aria-label={`Reorder ${label}`}
                      className="grid size-10 shrink-0 cursor-grab place-items-center rounded text-text-muted hover:text-text active:cursor-grabbing"
                    >
                      <GripVertical aria-hidden className="size-4" />
                    </div>
                    <span className="min-w-0 flex-1 truncate pr-2 text-sm" title={href}>{description}</span>
                    {([-1, 1] as const).map((direction) => {
                      const Icon = direction === -1 ? ChevronUp : ChevronDown;
                      const end = direction === -1 ? 0 : links.length - 1;
                      return (
                        <button
                          key={direction}
                          type="button"
                          aria-label={`Move ${label} ${direction === -1 ? "up" : "down"}`}
                          aria-disabled={index === end}
                          onClick={() => move(index, index + direction)}
                          className="grid size-10 shrink-0 place-items-center rounded text-text-muted hover:bg-surface-hover hover:text-text aria-disabled:cursor-default aria-disabled:opacity-25"
                        >
                          <Icon aria-hidden className="size-4" />
                        </button>
                      );
                    })}
                  </li>
                )}
              </Draggable>
            ))}
            {list.placeholder}
          </ul>
        )}
      </Droppable>
      <span role="status" className="sr-only">{announcement}</span>
    </DragDropContext>
  );
}
