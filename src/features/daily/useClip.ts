import {computed,onBeforeUnmount,onMounted,ref,watch,type Ref} from 'vue'
import type {Line} from './course'

export function useClip(source:Ref<string>,line:Ref<Line>){
  const player=ref<HTMLMediaElement>()
  const playing=ref(false)
  const heard=ref(false)
  const failed=ref(false)
  const error=ref('')
  const spoken=computed(()=>!source.value || failed.value)
  let frame=0
  let session=0
  function stop(){
    session++
    cancelAnimationFrame(frame)
    player.value?.pause()
    if(playing.value && spoken.value)window.speechSynthesis?.cancel()
    playing.value=false
  }
  function finish(){
    stop()
    heard.value=true
  }
  function mediaError(){
    stop()
    failed.value=true
    error.value='视频暂时无法播放，可以用系统朗读练习。'
  }
  async function play(rate=1){
    stop()
    const id=session
    error.value=''
    playing.value=true
    if(spoken.value){
      if(!window.speechSynthesis){playing.value=false;error.value='此浏览器无法朗读，请用 Edge 打开。';return}
      const voice=new SpeechSynthesisUtterance(line.value.en)
      voice.lang='en-US'
      voice.rate=rate
      voice.onend=()=>{if(session===id)finish()}
      voice.onerror=()=>{if(session===id){stop();error.value='朗读失败，请检查英语语音包。'}}
      window.speechSynthesis.speak(voice)
      return
    }
    const media=player.value!
    media.currentTime=line.value.start
    media.playbackRate=rate
    try {await media.play()} catch {
      if(id===session)mediaError()
      return
    }
    function check(){
      if(id!==session)return
      if(media.ended || media.currentTime>=line.value.end-.03)finish()
      else frame=requestAnimationFrame(check)
    }
    check()
  }
  watch([source,line],()=>{stop();heard.value=false;failed.value=false;error.value=''},{flush:'sync'})
  function pauseHidden(){if(document.hidden)stop()}
  onMounted(()=>document.addEventListener('visibilitychange',pauseHidden))
  onBeforeUnmount(()=>{stop();document.removeEventListener('visibilitychange',pauseHidden)})
  return {player,playing,heard,play,stop,spoken,mediaError,error}
}

export type Clip={video:string;line:Line}
