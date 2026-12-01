import { createGtabApp } from '@/app/createApp';
import { createExtensionPlatform } from '@/platform/extension';

const { app } = createGtabApp(createExtensionPlatform());
app.mount('#app');
