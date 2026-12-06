

import {computed, ref} from 'vue'
import {api} from '../../api'

import type {Ref} from 'vue'

export function useSettings(deps: {speed: Ref<number>;modelResult:Ref<string, string>}) {
const engine = ref({text_url:'',model:'',workspace:'',region:'cn-beijing',voice_us:'',voice_gb:'',rate:.8,tts_voice:'Cherry',tts_ready:false,text_ready:false,asr_ready:false,ffmpeg:false,node:false})
const savedEngine=ref({...engine.value})
const textKey = ref<string | undefined>()
const asrKey = ref<string | undefined>()
const showTextKey=ref(false)
const showAsrKey=ref(false)
const settingsDirty=computed(()=>JSON.stringify(engine.value)!==JSON.stringify(savedEngine.value) || textKey.value!==undefined || asrKey.value!==undefined)
function resetSettings(){
  engine.value={...savedEngine.value};textKey.value=undefined;asrKey.value=undefined
  deps.modelResult.value='';showTextKey.value=false;showAsrKey.value=false
}
async function loadSettings(){
  savedEngine.value=await api('settings');resetSettings();deps.speed.value=engine.value.rate
}

return {engine,savedEngine,textKey,asrKey,showTextKey,showAsrKey,settingsDirty,resetSettings,loadSettings}
}
