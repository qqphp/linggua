import './style.css'
import './shell.css'
import { createApp } from 'vue'
import App from './App.vue'

import {initializeProgress} from './features/learning/progressStore'

void initializeProgress().then(()=>createApp(App).mount('#app'))
