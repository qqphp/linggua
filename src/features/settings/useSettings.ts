import {computed, ref, watch, type Ref} from 'vue'
import {api, type EngineSettings} from '../../api'

export function useSettings({speed,section,act}: {
  speed:Ref<number>
  section:Ref<string>
  act:(action:()=>Promise<void>,success?:string)=>Promise<void>
}) {
const engine = ref<EngineSettings>({text_url:'',model:'',workspace:'',region:'cn-beijing',voice_us:'',voice_gb:'',rate:.8,tts_voice:'',tts_ready:false,text_ready:false,asr_ready:false,ffmpeg:false,node:false})
const savedEngine=ref({...engine.value})
const textKey = ref<string | undefined>()
const asrKey = ref<string | undefined>()
const showTextKey=ref(false)
const showAsrKey=ref(false)
const settingsDirty=computed(()=>JSON.stringify(engine.value)!==JSON.stringify(savedEngine.value) || textKey.value!==undefined || asrKey.value!==undefined)
function resetSettings(){
  engine.value={...savedEngine.value};textKey.value=undefined;asrKey.value=undefined
  modelResult.value='';showTextKey.value=false;showAsrKey.value=false
}
async function loadSettings(){
  savedEngine.value=await api('settings');resetSettings();speed.value=engine.value.rate
}

const settingsSection=computed(() => {
  const current = section.value
  return current === 'general' || current === 'logs' || current === 'voice' || current === 'network' ? current : 'model'
})
const modelSample=ref('A little progress every day adds up to fluency.')
const modelResult=ref('')
watch([()=>engine.value.text_url,()=>engine.value.model,textKey,modelSample],()=>modelResult.value='')
async function testModel(){await act(async()=>{
  const result=await api<{text:string}>('settings/test-model',{text_url:engine.value.text_url,model:engine.value.model,text_key:textKey.value,text:modelSample.value})
  modelResult.value=result.text
})}

async function saveSettings(){
  await act(async()=>{
    savedEngine.value=await api('settings',{...engine.value,text_key:textKey.value,asr_key:asrKey.value},'PUT')
    resetSettings();speed.value=engine.value.rate
  },'设置已保存')
}

return {savedEngine,loadSettings,form:{engine,textKey,asrKey,showTextKey,showAsrKey,settingsDirty,
  resetSettings,saveSettings,modelResult,modelSample,testModel,settingsSection}}
}
