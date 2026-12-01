<script setup lang="ts">
import { ref, computed, nextTick, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import TaskDialog from './TaskDialog.vue';
import { limits } from '@/domain/model';
import { suggestSiteName, websiteAddress } from '@/domain/url';
import { useWorkspace, WorkspaceIssue } from '@/stores/workspace';
import { useFeedback } from '@/stores/feedback';
import { pageById, savePage, saveLink, renameFolder } from '@/domain/library';
export interface LibraryDraft {
  kind: 'link' | 'page' | 'folder';
  pageId: string;
  folderId?: string;
  id?: string;
  name?: string;
  url?: string;
}
const props = defineProps<{ draft: LibraryDraft }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n(),
  store = useWorkspace(),
  feedback = useFeedback();
const name = ref(props.draft.name ?? ''),
  address = ref(props.draft.url ?? ''),
  error = ref(''),
  busy = ref(false),
  nameField = ref<HTMLInputElement>(),
  addressField = ref<HTMLInputElement>();
const heading = computed(() =>
  t(
    'ui.' +
      (props.draft.id
        ? props.draft.kind === 'link'
          ? 'editLink'
          : 'rename'
        : props.draft.kind === 'link'
          ? 'addLink'
          : 'addPage'),
  ),
);
onMounted(
  () =>
    void nextTick(() => {
      nameField.value?.focus();
      nameField.value?.select();
    }),
);
function suggestName(address: string) {
  if (!name.value.trim()) name.value = suggestSiteName(address);
}
// AI modified: suggest on complete input or blur so typing a partial hostname cannot claim the name.
function receiveAddress(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  if (
    !(event instanceof InputEvent) ||
    (!event.isComposing &&
      (['insertFromPaste', 'insertFromDrop', 'insertReplacementText'].includes(event.inputType) ||
        (event.data?.length ?? 0) > 1))
  )
    suggestName(input.value);
}
function pasteAddressInName(event: ClipboardEvent) {
  const pasted = event.clipboardData?.getData('text/plain').trim();
  if (
    props.draft.kind !== 'link' ||
    address.value.trim() ||
    !pasted ||
    !/^https?:\/\//i.test(pasted)
  )
    return;
  const url = websiteAddress(pasted);
  if (!url) return;
  event.preventDefault();
  address.value = url;
  suggestName(url);
  error.value = '';
}
function checkAddress() {
  const url = websiteAddress(address.value);
  if (url) {
    address.value = url;
    suggestName(url);
    error.value = '';
  } else if (address.value)
    error.value =
      /^[a-z][a-z0-9+.-]*:/i.test(address.value) && !/^https?:/i.test(address.value)
        ? 'protocol'
        : 'invalidUrl';
}
async function save() {
  if (busy.value) return;
  if (props.draft.kind === 'link') {
    if (!address.value.trim()) {
      error.value = 'urlRequired';
      addressField.value?.focus();
      return;
    }
    checkAddress();
    if (error.value) {
      addressField.value?.focus();
      return;
    }
  }
  if (!name.value.trim()) {
    error.value = props.draft.kind === 'page' ? 'pageNameRequired' : 'nameRequired';
    nameField.value?.focus();
    return;
  }
  busy.value = true;
  try {
    const { kind, pageId, id } = props.draft;
    await store.edit('pages', (library) => {
      if (kind === 'page') savePage(library, name.value, id);
      else {
        const page = pageById(library, pageId);
        if (kind === 'folder') renameFolder(page, id!, name.value);
        else saveLink(page, name.value, address.value, id, props.draft.folderId);
      }
    });
    feedback.notify(
      t(
        store.temporary
          ? 'ui.saveTemporary'
          : id
            ? 'ui.updated'
            : kind === 'page'
              ? 'ui.pageCreated'
              : 'ui.added',
        { name: name.value.trim() },
      ),
    );
    emit('close');
  } catch (failure) {
    error.value = failure instanceof WorkspaceIssue ? failure.message : 'saveFailed';
    if (error.value === 'saveFailed' && props.draft.kind === 'page' && !props.draft.id)
      error.value = 'pageCreateFailed';
  } finally {
    busy.value = false;
  }
}
// AI modified: keep form edits local until the persistent write succeeds.
async function cancel() {
  if (busy.value) return;
  if (
    (name.value !== (props.draft.name ?? '') || address.value !== (props.draft.url ?? '')) &&
    (await feedback.ask(t('ui.discard'), '', t('ui.discardAction'))) < 0
  )
    return;
  emit('close');
}
</script>
<template>
  <TaskDialog :title="heading" @close="cancel">
    <form novalidate @submit.prevent="save">
      <label class="field-label"
        >{{ t('ui.name')
        }}<input
          ref="nameField"
          v-model="name"
          class="field-input"
          :aria-invalid="
            !!error &&
            [
              'invalidName',
              'nameRequired',
              'linkNameLong',
              'pageNameLong',
              'duplicatePage',
              'pageNameRequired',
            ].includes(error)
          "
          :aria-describedby="error ? 'library-error' : undefined"
          required
          :maxlength="
            draft.kind === 'link'
              ? limits.title
              : draft.kind === 'folder'
                ? limits.folderTitle
                : limits.pageTitle
          "
          @paste="pasteAddressInName"
        />
      </label>
      <label v-if="draft.kind === 'link'" class="field-label"
        >{{ t('ui.url')
        }}<input
          ref="addressField"
          v-model="address"
          class="field-input"
          :aria-invalid="
            !!error && ['invalidUrl', 'urlRequired', 'protocol', 'duplicate'].includes(error)
          "
          :aria-describedby="error ? 'library-error' : undefined"
          required
          placeholder="github.com"
          @input="receiveAddress"
          @blur="checkAddress"
        />
      </label>
      <p v-if="error" id="library-error" role="alert" class="error">{{ t('ui.' + error) }}</p>
      <!-- AI modified: keep pointer focus in the field until Save validates it, so a blur error cannot move the button before click. -->
      <div class="actions dialog-actions" @mousedown.left.prevent>
        <button class="btn btn-ghost" type="button" @click="cancel">{{ t('ui.cancel') }}</button>
        <button class="btn btn-primary" :disabled="busy">
          {{ t('ui.save') }}
        </button>
      </div>
    </form>
  </TaskDialog>
</template>
