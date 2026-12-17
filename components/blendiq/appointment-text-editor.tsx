"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft, BellRing, CalendarCheck, CalendarClock, CalendarX, ChevronRight, MessageSquare, Plus, RotateCcw,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { messageVariables, variableChipClass, type MessageVariable } from "./appointment-text-variables";
import {
  appointmentTextTypes, fillMessage, messageLength, smsCharacterLimit,
  type AppointmentTextType, type AppointmentTextTypeId, type MessagePart,
} from "./appointment-text-messages";

type Drafts = Record<AppointmentTextTypeId, readonly MessagePart[]>;

const typeIcons: Record<AppointmentTextTypeId, LucideIcon> = {
  booked: CalendarCheck,
  cancelled: CalendarX,
  updated: CalendarClock,
  reminder: BellRing,
};

const defaultDrafts = Object.fromEntries(appointmentTextTypes.map((type) => [type.id, type.template])) as Drafts;
const editorChipClass = `${variableChipClass} bg-accent text-[0.85em] text-accent-foreground`;
const variableNames = Object.keys(messageVariables) as MessageVariable[];
const subscribeToHydration = () => () => {};

function readParts(element: Node): MessagePart[] {
  const parts: MessagePart[] = [];
  const append = (part: MessagePart) => {
    const last = parts.at(-1);
    if (typeof part === "string" && typeof last === "string") parts[parts.length - 1] = last + part;
    else if (part) parts.push(part);
  };
  const endsWithNewline = () => {
    const last = parts.at(-1);
    return typeof last === "string" && last.endsWith("\n");
  };
  let previousWasBlock = false;

  for (const node of element.childNodes) {
    if (node instanceof HTMLElement) {
      // Browsers use a final <br> to keep an empty editing line selectable.
      if (node.tagName === "BR" && node === element.lastChild) break;

      const isBlock = node.tagName === "DIV" || node.tagName === "P";
      if (previousWasBlock || (isBlock && parts.length && !endsWithNewline())) append("\n");

      const variable = node.dataset.variable;
      if (variable && Object.hasOwn(messageVariables, variable)) {
        append({ variable: variable as MessageVariable });
      } else if (node.tagName === "BR") {
        append("\n");
      } else {
        readParts(node).forEach(append);
      }
      previousWasBlock = isBlock;
    } else if (node.nodeType === Node.TEXT_NODE && node.textContent) {
      if (previousWasBlock) append("\n");
      append(node.textContent);
      previousWasBlock = false;
    }
  }

  return parts;
}

const lengthOf = (element: Node) => messageLength(readParts(element));

/** Worst-case length of what a range covers, such as a selection about to be replaced. */
function rangeLength(range: AbstractRange) {
  if (range.collapsed) return 0;
  const contents = document.createRange();
  contents.setStart(range.startContainer, range.startOffset);
  contents.setEnd(range.endContainer, range.endOffset);
  const holder = document.createElement("div");
  holder.append(contents.cloneContents());
  return lengthOf(holder);
}

function fitText(text: string, room: number) {
  if (text.length <= room) return text;
  if (room <= 0) return "";
  // Don't split an emoji or other surrogate pair.
  return text.slice(0, /[\uD800-\uDBFF]/.test(text[room - 1]) ? room - 1 : room);
}

function getEditorSelection(editor: HTMLElement, selection: Selection | null) {
  if (!selection?.rangeCount) return null;
  const range = selection.getRangeAt(0);
  return editor.contains(range.commonAncestorContainer) ? range : null;
}

/** Stops typing past the limit, like a maxlength field. Paste and variables are checked in insertPart. */
function limitTyping(event: InputEvent) {
  const editor = event.currentTarget;
  if (!(editor instanceof HTMLElement)) return;

  const { inputType } = event;
  const added = inputType === "insertParagraph" || inputType === "insertLineBreak" ? 1
    : inputType === "insertText" || inputType === "insertReplacementText"
      ? (event.data ?? event.dataTransfer?.getData("text/plain") ?? "").length
      : 0;
  if (!added) return;

  const targetRanges = event.getTargetRanges();
  const selection = getEditorSelection(editor, window.getSelection());
  const replaced = targetRanges.length
    ? targetRanges.reduce((total, range) => total + rangeLength(range), 0)
    : selection ? rangeLength(selection) : 0;
  const room = smsCharacterLimit - lengthOf(editor) + replaced;
  if (added <= room) return;

  event.preventDefault();
  // Keep what fits of a multi-character insert, such as autocomplete or dictation.
  const fitted = inputType === "insertText" && event.data ? fitText(event.data, room) : "";
  if (fitted) document.execCommand("insertText", false, fitted);
}

function createChip(variable: MessageVariable) {
  const chip = document.createElement("span");
  chip.contentEditable = "false";
  chip.dataset.variable = variable;
  chip.className = editorChipClass;
  chip.textContent = messageVariables[variable].label;
  return chip;
}

export default function AppointmentTextEditor() {
  const [openTypeId, setOpenTypeId] = useState<AppointmentTextTypeId | null>("booked");
  const [drafts, setDrafts] = useState(defaultDrafts);
  const viewRef = useRef<HTMLDivElement>(null);
  const focusAfterNavigation = useRef<string>(null);
  const openType = appointmentTextTypes.find((type) => type.id === openTypeId);

  // Keep keyboard and screen reader users oriented when one view replaces the other.
  useEffect(() => {
    const selector = focusAfterNavigation.current;
    focusAfterNavigation.current = null;
    if (selector) viewRef.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  }, [openTypeId]);

  function openMessage(id: AppointmentTextTypeId) {
    focusAfterNavigation.current = "[data-view-heading]";
    setOpenTypeId(id);
  }

  function showAllMessages() {
    focusAfterNavigation.current = `[data-type="${openTypeId}"]`;
    setOpenTypeId(null);
  }

  return (
    <div data-snow="card" className="overflow-hidden rounded-3xl border border-border bg-card text-card-foreground shadow-2xl shadow-black/5 dark:shadow-black/40">
      <div className="flex items-center gap-3 border-b border-border bg-muted/50 px-4 py-3.5 sm:px-6">
        {openType ? (
          <button
            type="button"
            onClick={showAllMessages}
            className="group -mx-1.5 -my-1 flex items-center gap-3 rounded-xl py-1 pr-3 pl-1.5 text-sm font-semibold outline-none transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
              <ArrowLeft aria-hidden="true" className="size-4.5 transition-transform group-hover:-translate-x-0.5" />
            </span>
            <span><span className="sr-only">Back to </span>Appointment texts</span>
          </button>
        ) : (
          <>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
              <MessageSquare aria-hidden="true" className="size-4.5" />
            </span>
            <p className="text-sm font-semibold">Appointment texts</p>
          </>
        )}
      </div>

      <div ref={viewRef}>
        {openType ? (
          <MessageEditor
            key={openType.id}
            type={openType}
            parts={drafts[openType.id]}
            onChange={(parts) => setDrafts((current) => ({ ...current, [openType.id]: parts }))}
          />
        ) : (
          <MessageTypeList drafts={drafts} onOpen={openMessage} />
        )}
      </div>
    </div>
  );
}

function MessageTypeList({ drafts, onOpen }: { drafts: Drafts; onOpen: (id: AppointmentTextTypeId) => void }) {
  return (
    <div className="p-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-4 motion-safe:duration-300 sm:p-6">
      <p className="text-sm leading-6 text-muted-foreground">Customize the texts your clients receive.</p>
      <ul className="mt-4 space-y-3">
        {appointmentTextTypes.map((type) => {
          const Icon = typeIcons[type.id];
          const parts = drafts[type.id];
          const edited = JSON.stringify(parts) !== JSON.stringify(type.template);

          return (
            <li key={type.id}>
              <button
                type="button"
                data-type={type.id}
                onClick={() => onOpen(type.id)}
                className="group flex w-full items-center gap-3.5 rounded-2xl border border-border bg-muted/50 p-3.5 text-left outline-none transition-colors hover:border-ring/50 hover:bg-muted focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring sm:gap-4 sm:p-4"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
                  <Icon aria-hidden="true" className="size-4.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{type.title}</span>
                  <span className="mt-1 block text-sm leading-5 text-muted-foreground">{type.description}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium tabular-nums text-muted-foreground">
                    {messageLength(parts)}/{smsCharacterLimit} characters
                    {edited && (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-[0.7rem] font-semibold text-accent-foreground">Edited</span>
                    )}
                  </span>
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

type MessageEditorProps = {
  type: AppointmentTextType;
  parts: readonly MessagePart[];
  onChange: (parts: readonly MessagePart[]) => void;
};

function MessageEditor({ type, parts, onChange }: MessageEditorProps) {
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const editorRef = useRef<HTMLDivElement>(null);
  const savedSelection = useRef<Range>(null);
  // The browser owns the editor's DOM while editing, so React renders it only from this
  // seed: the saved draft when the message opens, or the template after a reset.
  const [seed, setSeed] = useState(() => ({ parts, key: 0 }));
  const length = messageLength(parts);
  const room = smsCharacterLimit - length;
  const preview = fillMessage(parts, "example");

  const attachEditor = useCallback((editor: HTMLDivElement | null) => {
    editorRef.current = editor;
    if (!editor) return;
    editor.addEventListener("beforeinput", limitTyping);
    return () => editor.removeEventListener("beforeinput", limitTyping);
  }, []);

  function rememberSelection() {
    const editor = editorRef.current;
    if (!editor) return;

    const range = getEditorSelection(editor, window.getSelection());
    if (range) savedSelection.current = range.cloneRange();
  }

  function insertPart(part: MessagePart) {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection) return;

    const savedRange = savedSelection.current;
    const range = getEditorSelection(editor, selection)?.cloneRange()
      ?? (savedRange && editor.contains(savedRange.commonAncestorContainer) ? savedRange : null);
    const prefix = !range && typeof part !== "string" && /\S$/.test(editor.textContent ?? "") ? " " : "";

    // Pasted text is trimmed to fit; a variable goes in only if its longest value fits.
    const insertionRoom = smsCharacterLimit - lengthOf(editor) + (range ? rangeLength(range) : 0) - prefix.length;
    let content: string | HTMLElement;
    if (typeof part === "string") {
      content = fitText(part, insertionRoom);
      if (!content) return;
    } else {
      if (messageVariables[part.variable].longest.length > insertionRoom) return;
      content = createChip(part.variable);
    }

    const insertionRange = range ?? document.createRange();
    if (!range) {
      insertionRange.selectNodeContents(editor);
      insertionRange.collapse(false);
    }

    editor.focus();
    selection.removeAllRanges();
    selection.addRange(insertionRange);

    const command = typeof content === "string" ? "insertText" : "insertHTML";
    const value = typeof content === "string" ? content : prefix + content.outerHTML;

    // Native editing commands keep insertion in the browser's undo history.
    if (!document.execCommand?.(command, false, value)) {
      const node = typeof content === "string" ? document.createTextNode(content) : content;
      const fragment = document.createDocumentFragment();
      if (prefix) fragment.append(prefix);
      fragment.append(node);
      insertionRange.deleteContents();
      insertionRange.insertNode(fragment);
      insertionRange.setStartAfter(node);
      insertionRange.collapse(true);
    } else if (typeof content !== "string") {
      // Some browsers leave the caret inside the non-editable chip after insertion.
      const focus = selection.focusNode;
      const insertedChip = (focus instanceof Element ? focus : focus?.parentElement)?.closest("[data-variable]");
      if (insertedChip && editor.contains(insertedChip)) {
        const caret = document.createRange();
        caret.setStartAfter(insertedChip);
        caret.collapse(true);
        selection.removeAllRanges();
        selection.addRange(caret);
      }
    }

    onChange(readParts(editor));
    rememberSelection();
  }

  function resetExample() {
    savedSelection.current = null;
    setSeed((current) => ({ parts: type.template, key: current.key + 1 }));
    onChange(type.template);
  }

  return (
    <div className="space-y-5 p-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-right-4 motion-safe:duration-300 sm:p-6">
      <div>
        <h3 data-view-heading tabIndex={-1} className="text-xl font-bold tracking-tight outline-none sm:text-2xl">
          {type.title}
        </h3>
        <p id="appointment-text-help" className="mt-1.5 text-sm leading-6 text-muted-foreground">
          {type.description} Place your cursor where you want a variable and choose one below.
        </p>
      </div>

      <div>
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <p id="appointment-message-label" className="text-sm font-semibold">Message</p>
          <p
            id="appointment-message-count"
            className={cn(
              "text-xs font-medium tabular-nums",
              room < 0 ? "text-destructive" : room <= 10 ? "text-primary" : "text-muted-foreground",
            )}
          >
            {length}/{smsCharacterLimit}
            <span className="sr-only"> characters</span>
          </p>
        </div>
        <div
          key={seed.key}
          ref={attachEditor}
          role="textbox"
          aria-multiline="true"
          aria-readonly={!hydrated}
          aria-labelledby="appointment-message-label"
          aria-describedby="appointment-text-help appointment-message-count appointment-message-limit"
          contentEditable={hydrated}
          suppressContentEditableWarning
          onSelect={rememberSelection}
          onBlur={rememberSelection}
          onInput={(event) => onChange(readParts(event.currentTarget))}
          onPaste={(event) => {
            event.preventDefault();
            const text = event.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
            if (text) insertPart(text);
          }}
          onDrop={(event) => event.preventDefault()}
          className="min-h-30 cursor-text rounded-xl border border-input bg-muted p-3 text-base leading-7 wrap-anywhere whitespace-pre-wrap outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring sm:p-4"
        >
          {seed.parts.map((part, index) => typeof part === "string" ? part : (
            <span key={index} data-variable={part.variable} contentEditable={false} className={editorChipClass}>
              {messageVariables[part.variable].label}
            </span>
          ))}
        </div>
        <p id="appointment-message-limit" aria-live="polite" className="mt-2 text-xs leading-5 text-muted-foreground">
          {room < 0
            ? `Remove ${-room} ${room === -1 ? "character" : "characters"} to fit one ${smsCharacterLimit}-character text.`
            : room === 0
              ? `You’ve reached the ${smsCharacterLimit}-character limit for one text.`
              : "Counted with your longest client name, date, and time, so every client’s text fits in one SMS."}
        </p>
      </div>

      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-semibold">Insert variable</legend>
        <div className="grid max-w-lg gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
          {variableNames.map((variable) => (
            <Button
              key={variable}
              type="button"
              variant="ghost"
              disabled={messageVariables[variable].longest.length > room}
              className="h-auto min-h-9 rounded-full border-border bg-muted px-2.5 text-xs text-foreground hover:border-ring/50 hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring dark:hover:bg-accent"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => insertPart({ variable })}
            >
              <Plus aria-hidden="true" className="size-3.5 text-primary" />
              {messageVariables[variable].label}
            </Button>
          ))}
        </div>
      </fieldset>

      <div className="rounded-xl border border-border bg-background p-3 sm:p-4">
        <h4 className="text-center text-xs font-medium text-muted-foreground">Text Message · SMS preview</h4>
        {preview.trim() ? (
          <p className="mt-3 ml-auto w-fit max-w-[92%] rounded-2xl rounded-br-sm bg-blendiq-sms px-3.5 py-2.5 text-sm leading-6 wrap-anywhere whitespace-pre-wrap text-white">
            {preview}
          </p>
        ) : (
          <p className="mt-3 text-center text-sm text-muted-foreground">Your message will appear here as you type.</p>
        )}
      </div>

      <div className="flex justify-end">
        <Button type="button" size="sm" variant="ghost" onClick={resetExample} className="min-h-9 text-primary hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring dark:hover:bg-accent">
          <RotateCcw aria-hidden="true" />
          Reset example
        </Button>
      </div>
    </div>
  );
}
