"use client";

import { useEffect, useState, type RefObject } from "react";
import type { InteriorUi } from "@/game/world/interiors/caliza/CalizaTower";

const EMPTY: InteriorUi = { prompt: "", menu: false, current: 0, floors: [], choice: null };

/** Reads the tower's prompt ref. The 3D scene writes it; this only displays it. */
export function InteriorHud({ uiRef }: { uiRef: RefObject<InteriorUi> }) {
  const [ui, setUi] = useState<InteriorUi>(EMPTY);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = uiRef.current ?? EMPTY;
      setUi((current) => {
        if (current.prompt === next.prompt && current.menu === next.menu && current.current === next.current) return current;
        return { prompt: next.prompt, menu: next.menu, current: next.current, floors: next.floors, choice: null };
      });
    }, 160);
    return () => window.clearInterval(timer);
  }, [uiRef]);

  if (!ui.prompt && !ui.menu) return null;
  return (
    <div className="nl-interior">
      {ui.prompt ? (
        <p className="nl-interior-prompt">
          {ui.prompt.startsWith("E") ? <kbd>E</kbd> : null}
          {ui.prompt.replace(/^E\s*/, "")}
        </p>
      ) : null}
      {ui.menu ? (
        <div className="nl-elevator" role="group" aria-label="Elevator floors">
          {ui.floors.map((floor) => (
            <button
              key={floor.index}
              type="button"
              aria-current={floor.index === ui.current}
              onClick={() => {
                if (uiRef.current) uiRef.current.choice = floor.index;
              }}
            >
              {floor.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
