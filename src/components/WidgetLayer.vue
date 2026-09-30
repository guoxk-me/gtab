<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { AppLocale } from "../i18n";
import { useContextMenu } from "../composables/useContextMenu";
import type { ContextMenuItem } from "./ContextMenu.vue";
import ContextMenu from "./ContextMenu.vue";
import WidgetConfigDialog from "./WidgetConfigDialog.vue";
import { widgetRegistry, widgetTypeList } from "../widgets/registry";
import {
  addWidget,
  canAddWidget,
  moveWidget,
  removeWidget,
  updateWidgetConfig,
} from "../widgets/widgetActions";
import type { WidgetInstance } from "../widgets/types";

const props = defineProps<{
  widgets: WidgetInstance[];
  locale: AppLocale;
}>();

const emit = defineEmits<{
  "update:widgets": [widgets: WidgetInstance[]];
}>();

const { t } = useI18n();
const { open, position, showAt, close } = useContextMenu();

const menuTarget = ref<"canvas" | WidgetInstance>("canvas");
const editingWidget = ref<WidgetInstance | null>(null);

const blockedSelector =
  "[data-search-bar], [data-quick-links], button, a, input, textarea, select, label";

function isBlockedTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest(blockedSelector));
}

function onCanvasContextMenu(event: MouseEvent) {
  if (isBlockedTarget(event.target)) return;
  menuTarget.value = "canvas";
  showAt(event);
}

function onWidgetContextMenu(event: MouseEvent, widget: WidgetInstance) {
  menuTarget.value = widget;
  showAt(event);
}

function updateWidgets(next: WidgetInstance[]) {
  emit("update:widgets", next);
}

const menuItems = computed<ContextMenuItem[]>(() => {
  if (menuTarget.value === "canvas") {
    return [
      {
        id: "add-widget",
        label: t("widgets.add"),
        icon: "icon-[solar--widget-add-linear]",
        children: widgetTypeList.map((type) => ({
          id: `add:${type}`,
          label: t(widgetRegistry[type].labelKey),
          icon: widgetRegistry[type].icon,
          disabled: !canAddWidget(props.widgets, type),
        })),
      },
    ];
  }

  const widget = menuTarget.value;
  const index = props.widgets.findIndex((item) => item.id === widget.id);

  return [
    {
      id: "configure",
      label: t("widgets.configure"),
      icon: "icon-[solar--settings-linear]",
    },
    {
      id: "move-up",
      label: t("settings.moveUp"),
      icon: "icon-[solar--alt-arrow-up-linear]",
      disabled: index <= 0,
    },
    {
      id: "move-down",
      label: t("settings.moveDown"),
      icon: "icon-[solar--alt-arrow-down-linear]",
      disabled: index < 0 || index >= props.widgets.length - 1,
    },
    { id: "separator", label: "" },
    {
      id: "remove",
      label: t("widgets.remove"),
      icon: "icon-[solar--trash-bin-trash-linear]",
      danger: true,
    },
  ];
});

function onMenuSelect(actionId: string) {
  close();

  if (actionId.startsWith("add:")) {
    const type = actionId.slice(4) as WidgetInstance["type"];
    updateWidgets(addWidget(props.widgets, type));
    return;
  }

  if (menuTarget.value === "canvas") return;
  const widget = menuTarget.value;

  if (actionId === "configure") {
    editingWidget.value = JSON.parse(JSON.stringify(widget));
    return;
  }

  if (actionId === "move-up") {
    updateWidgets(moveWidget(props.widgets, widget.id, -1));
    return;
  }

  if (actionId === "move-down") {
    updateWidgets(moveWidget(props.widgets, widget.id, 1));
    return;
  }

  if (actionId === "remove") {
    updateWidgets(removeWidget(props.widgets, widget.id));
  }
}

function onConfigSave(config: WidgetInstance["config"]) {
  if (!editingWidget.value) return;
  updateWidgets(updateWidgetConfig(props.widgets, editingWidget.value.id, config));
  editingWidget.value = null;
}
</script>

<template>
  <section
    data-widget-layer
    class="flex w-full flex-col items-center gap-6 min-h-[120px]"
    @contextmenu="onCanvasContextMenu"
  >
    <p
      v-if="widgets.length === 0"
      class="pointer-events-none select-none text-center text-sm transition-colors duration-500 text-white/30 dark:text-white/30 light:text-slate-400"
    >
      {{ t("widgets.emptyHint") }}
    </p>

    <div
      v-for="widget in widgets"
      :key="widget.id"
      data-widget-instance
      class="w-full flex justify-center"
      @contextmenu.stop="onWidgetContextMenu($event, widget)"
    >
      <component
        :is="widgetRegistry[widget.type].component"
        v-bind="widget.type === 'clock' ? { ...widget.config, locale } : widget.config"
      />
    </div>
  </section>

  <ContextMenu
    :open="open"
    :position="position"
    :items="menuItems"
    @select="onMenuSelect"
    @close="close"
  />

  <WidgetConfigDialog :widget="editingWidget" @save="onConfigSave" @close="editingWidget = null" />
</template>
