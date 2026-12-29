import { useEffect, useState } from "react";

// Each departure gets one identifier, reused on retries and across reloads.
export function useExamExits(
  aid: string | undefined,
  initial: string[] | null,
  threshold: number,
) {
  const [count, setCount] = useState(0);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (!aid || initial === null) return;
    const prefix = "exam-exit-" + aid + "-";
    const inFlight = new Set<string>();
    let left = false,
      active = true;
    const known = new Set(initial);
    const queue = new Set(
      Object.keys(localStorage)
        .filter((key) => key.startsWith(prefix))
        .map((key) => key.slice(prefix.length)),
    );
    for (const id of queue) {
      if (known.has(id)) {
        localStorage.removeItem(prefix + id);
        queue.delete(id);
      } else known.add(id);
    }
    function publish() {
      if (!active) return;
      setCount(Math.min(threshold, known.size));
      setPending(queue.size > 0);
    }
    async function record(eventId: string) {
      if (inFlight.has(eventId) || !active) return;
      inFlight.add(eventId);
      try {
        const res = await fetch("/api/attempts/" + aid + "/exit", {
          method: "POST",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventId }),
        });
        if (!res.ok) {
          if (res.status === 401 && active)
            location.replace("/login?expired=1");
          return;
        }
        const result = await res.json();
        localStorage.removeItem(prefix + eventId);
        queue.delete(eventId);
        for (const id of result.exit_events) known.add(id);
        if (active && result.status !== "in_progress") {
          active = false;
          for (const key of queue) localStorage.removeItem(prefix + key);
          localStorage.removeItem("pending-" + aid);
          location.replace("/results/" + aid);
        }
      } catch {
        // Retry the same event after a connection interruption.
      } finally {
        inFlight.delete(eventId);
        publish();
      }
    }
    function retry() {
      for (const id of queue) void record(id);
    }
    function leave() {
      if (!active || left || known.size >= threshold) return;
      left = true;
      const id = crypto.randomUUID();
      known.add(id);
      queue.add(id);
      localStorage.setItem(prefix + id, "1");
      publish();
      void record(id);
    }
    function visibility() {
      if (document.visibilityState === "hidden") leave();
      else {
        left = false;
        retry();
      }
    }
    publish();
    retry();
    const timer = setInterval(retry, 3000);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", visibility);
    window.addEventListener("online", retry);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", visibility);
      window.removeEventListener("online", retry);
    };
  }, [aid, initial, threshold]);
  return { count, pending };
}
