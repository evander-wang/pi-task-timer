import type {
  ExtensionAPI,
  ExtensionContext,
} from "@earendil-works/pi-coding-agent";

const STATUS_ID = "task-timer";
const UPDATE_INTERVAL_MS = 1000;

function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return [hours, minutes, seconds]
      .map((value) => value.toString().padStart(2, "0"))
      .join(":");
  }

  return [minutes, seconds]
    .map((value) => value.toString().padStart(2, "0"))
    .join(":");
}

export default function (pi: ExtensionAPI) {
  let startedAt: number | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let activeContext: ExtensionContext | undefined;

  function renderElapsed(ctx: ExtensionContext, prefix = "⏱") {
    if (startedAt === undefined) return;

    ctx.ui.setStatus(
      STATUS_ID,
      ctx.ui.theme.fg("accent", `${prefix} ${formatDuration(Date.now() - startedAt)}`),
    );
  }

  function clearTimer() {
    if (timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
    startedAt = undefined;
    activeContext = undefined;
  }

  pi.on("session_start", async (_event, ctx) => {
    ctx.ui.setStatus(STATUS_ID, ctx.ui.theme.fg("dim", "⏱ Ready"));
  });

  pi.on("agent_start", async (_event, ctx) => {
    // Keep one timer across retries and automatic compaction runs.
    if (startedAt !== undefined) return;

    startedAt = Date.now();
    activeContext = ctx;
    renderElapsed(ctx);

    timer = setInterval(() => {
      if (activeContext !== undefined) {
        renderElapsed(activeContext);
      }
    }, UPDATE_INTERVAL_MS);
  });

  pi.on("agent_settled", async (_event, ctx) => {
    if (startedAt === undefined) return;

    const elapsed = formatDuration(Date.now() - startedAt);
    clearTimer();
    ctx.ui.setStatus(STATUS_ID, ctx.ui.theme.fg("success", `✓ Done ${elapsed}`));
  });

  pi.on("session_shutdown", async (_event, ctx) => {
    clearTimer();
    ctx.ui.setStatus(STATUS_ID, undefined);
  });
}
