import { useState, type FormEvent } from "react";
import { getAccount } from "../../account/store";
import { CODE_LENGTH, cleanRoomCode, createRoomCode } from "./connection";
import { button, field, panel, primaryButton } from "./styles";

interface EntryFormProps {
  initialCode: string;
  onEnter: (name: string, code: string) => void;
  onExit: () => void;
}

export function EntryForm({ initialCode, onEnter, onExit }: EntryFormProps) {
  const [name, setName] = useState(() => getAccount().name);
  const [code, setCode] = useState(initialCode);
  const hasName = name.trim().length > 0;

  const join = (event: FormEvent) => {
    event.preventDefault();
    if (hasName && code.length === CODE_LENGTH) onEnter(name.trim(), code);
  };

  return (
    <form onSubmit={join} className={`${panel} space-y-3`}>
      <h1 className="font-display text-3xl font-extrabold text-foreground">ESCAPE HUNT</h1>
      <p className="text-sm text-muted-foreground">
        3 to 6 players. One is the monster. Survivors repair two mechanisms and escape.
      </p>
      <input
        aria-label="Your name"
        placeholder="Your name"
        maxLength={16}
        value={name}
        onChange={(e) => setName(e.target.value)}
        className={field}
      />
      <button
        type="button"
        disabled={!hasName}
        onClick={() => onEnter(name.trim(), createRoomCode())}
        className={`${primaryButton} w-full`}
      >
        Create a room
      </button>
      <div className="flex gap-2">
        <input
          aria-label="Room code"
          placeholder="Room code"
          value={code}
          onChange={(e) => setCode(cleanRoomCode(e.target.value))}
          className={`${field} uppercase tracking-widest`}
        />
        <button type="submit" disabled={!hasName || code.length !== CODE_LENGTH} className={button}>
          Join
        </button>
      </div>
      <button type="button" onClick={onExit} className={`${button} w-full`}>
        Back to main menu
      </button>
    </form>
  );
}
