import {onBeforeUnmount, ref, type Ref} from 'vue'

export function useRecording(deps: {
  busy: Ref<boolean>
  failure: Ref<string>
  act: (action: () => Promise<void>, success?: string) => Promise<void>
  isActive: () => boolean
  onRecorded?: () => void
}) {
  const recording=ref(false)
  const audio=ref('')
  const recordedPlayer=ref<HTMLAudioElement>()
  let recorder:MediaRecorder|undefined
  let stream:MediaStream|undefined
  let recordingLimit=0
  let generation=0

  function resetRecording(discardAudio=true){
    generation++
    if(recorder?.state==='recording') recorder.stop()
    stream?.getTracks().forEach(track=>track.stop())
    recordedPlayer.value?.pause()
    clearTimeout(recordingLimit); recording.value=false
    if(discardAudio && audio.value){ URL.revokeObjectURL(audio.value); audio.value='' }
  }
  async function record(){
    if(recording.value){recorder?.stop();return}
    if(deps.busy.value)return
    window.speechSynthesis?.cancel()
    resetRecording(false)
    const session=generation
    await deps.act(async()=>{
      let captured:MediaStream
      try {captured=await navigator.mediaDevices.getUserMedia({audio:true})}
      catch {throw new Error('无法访问麦克风，请检查浏览器的站点权限和 Windows 麦克风设置。')}
      if(session!==generation || !deps.isActive()){captured.getTracks().forEach(track=>track.stop());return}
      stream=captured
      let current:MediaRecorder
      try {current=new MediaRecorder(captured)}
      catch {captured.getTracks().forEach(track=>track.stop());throw new Error('此浏览器无法录音，请在 Microsoft Edge 中打开。')}
      recorder=current
      const chunks:Blob[]=[]
      current.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)}
      current.onerror=()=>{resetRecording(false);deps.failure.value='录音中断，请检查设备后重试。之前的录音仍保留在本页。'}
      current.onstop=()=>{
        captured.getTracks().forEach(track=>track.stop())
        if(session!==generation)return
        clearTimeout(recordingLimit); recording.value=false
        if(chunks.length){
          const nextAudio=URL.createObjectURL(new Blob(chunks,{type:chunks[0].type}))
          if(audio.value)URL.revokeObjectURL(audio.value)
          audio.value=nextAudio
          deps.onRecorded?.()
        }
      }
      try {current.start()}
      catch {resetRecording(false);throw new Error('录音未能开始，请检查设备或浏览器后重试。')}
      recording.value=true;recordingLimit=window.setTimeout(()=>current.stop(),30000)
    })
  }
  onBeforeUnmount(()=>resetRecording())
  return {recording,audio,recordedPlayer,resetRecording,record}
}
