import {
  draggable,
  dropTargetForElements,
} from '@atlaskit/pragmatic-drag-and-drop/element/adapter';
import { combine } from '@atlaskit/pragmatic-drag-and-drop/combine';
import {
  attachClosestEdge,
  extractClosestEdge,
} from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge';
import type { ObjectDirective } from 'vue';
import { dropIntent } from '@/domain/drop-intent';
import type { Destination } from '@/domain/library';
type DropCommand = (id: string, destination: Destination, sourcePage: string) => void;
type Binding = {
  pageId: string;
  entryId?: string;
  kind?: 'link' | 'folder';
  nested?: boolean;
  drop: DropCommand;
};
export function useLibraryDrag() {
  const cleanups = new WeakMap<HTMLElement, () => void>();
  const bindings = new WeakMap<HTMLElement, Binding>();
  const directive: ObjectDirective<HTMLElement, Binding> = {
    mounted(element, { value: binding }) {
      bindings.set(element, binding);
      let timer: ReturnType<typeof setTimeout> | undefined;
      let centerSince: number | undefined;
      function reset() {
        clearTimeout(timer);
        centerSince = undefined;
        delete element.dataset.dropIntent;
      }
      const target = dropTargetForElements({
        element,
        canDrop: ({ source }) => source.data.library === true,
        getData: ({ input, source }) => {
          const current = bindings.get(element)!;
          if (!current.entryId) {
            // AI modified: identify cross-page drops and moves from a folder back to its own page.
            if (
              (source.data.page !== current.pageId || source.data.nested === true) &&
              (element.hasAttribute('data-page-tab') || element.closest('.folder-drops'))
            )
              element.dataset.dropIntent = 'page';
            return { intent: 'page' };
          }
          if (source.data.id === current.entryId) {
            reset();
            return { intent: 'cancel' };
          }
          const rect = element.getBoundingClientRect();
          const fraction = (input.clientX - rect.left) / Math.max(1, rect.width);
          const central = fraction > 0.25 && fraction < 0.75;
          if (!central) reset();
          else centerSince ??= performance.now();
          const hit = attachClosestEdge({}, { input, element, allowedEdges: ['left', 'right'] });
          const edge = extractClosestEdge(hit);
          const intent = dropIntent(
            central ? fraction : edge === 'left' ? 0 : 1,
            centerSince === undefined ? 0 : performance.now() - centerSince,
            !current.nested && source.data.kind === 'link',
            current.kind === 'folder',
          );
          element.dataset.dropIntent = intent ?? 'waiting';
          if (intent === null) {
            clearTimeout(timer);
            timer = setTimeout(
              () => {
                if (centerSince !== undefined) element.dataset.dropIntent = 'inside';
              },
              Math.max(0, 120 - (performance.now() - centerSince!)),
            );
          }
          return { intent };
        },
        onDragLeave: reset,
        onDrop: ({ source, location }) => {
          const current = bindings.get(element)!;
          const hovered = location.current.dropTargets[0];
          const intent = element.dataset.dropIntent ?? hovered?.data.intent;
          reset();
          if (
            hovered?.element !== element ||
            typeof source.data.id !== 'string' ||
            typeof source.data.page !== 'string'
          )
            return;
          if (!current.entryId)
            current.drop(
              source.data.id,
              { kind: 'page', pageId: current.pageId },
              source.data.page,
            );
          else if (intent === 'before' || intent === 'after' || intent === 'inside')
            current.drop(
              source.data.id,
              { kind: intent, targetId: current.entryId, pageId: current.pageId },
              source.data.page,
            );
        },
      });
      const source = binding.entryId
        ? draggable({
            element,
            getInitialData: () => ({
              library: true,
              id: bindings.get(element)?.entryId,
              page: bindings.get(element)?.pageId,
              kind: bindings.get(element)?.kind,
              nested: Boolean(bindings.get(element)?.nested),
            }),
            onDragStart: () => {
              document.documentElement.dataset.dragging = 'true';
            },
            onDrop: () => {
              delete document.documentElement.dataset.dragging;
            },
          })
        : () => {};
      cleanups.set(element, combine(source, target, reset));
    },
    updated(element, { value }) {
      bindings.set(element, value);
    },
    unmounted(element) {
      cleanups.get(element)?.();
      bindings.delete(element);
      delete document.documentElement.dataset.dragging;
    },
  };
  return directive;
}
