import { createGtabApp } from '@/app/createApp';
import { createWebPlatform } from '@/platform/web';

const { app } = createGtabApp(createWebPlatform());
app.mount('#app');
