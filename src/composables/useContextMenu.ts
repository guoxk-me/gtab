import { onMounted, onUnmounted, ref } from "vue";

export interface ContextMenuPosition {
  x: number;
  y: number;
}

const MENU_WIDTH = 220;
const MENU_HEIGHT = 280;

function clampPosition(x: number, y: number): ContextMenuPosition {
  const maxX = Math.max(8, window.innerWidth - MENU_WIDTH - 8);
  const maxY = Math.max(8, window.innerHeight - MENU_HEIGHT - 8);
  return {
    x: Math.min(Math.max(8, x), maxX),
    y: Math.min(Math.max(8, y), maxY),
  };
}

export function useContextMenu() {
  const open = ref(false);
  const position = ref<ContextMenuPosition>({ x: 0, y: 0 });

  function showAt(event: MouseEvent) {
    event.preventDefault();
    position.value = clampPosition(event.clientX, event.clientY);
    open.value = true;
  }

  function close() {
    open.value = false;
  }

  function onDocumentPointerDown(event: PointerEvent) {
    if (!open.value) return;
    const target = event.target;
    if (target instanceof Element && target.closest("[data-context-menu]")) return;
    close();
  }

  function onDocumentKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") close();
  }

  onMounted(() => {
    document.addEventListener("pointerdown", onDocumentPointerDown);
    document.addEventListener("keydown", onDocumentKeyDown);
  });

  onUnmounted(() => {
    document.removeEventListener("pointerdown", onDocumentPointerDown);
    document.removeEventListener("keydown", onDocumentKeyDown);
  });

  return {
    open,
    position,
    showAt,
    close,
  };
}
