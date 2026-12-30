<script setup lang="ts">
import type {LifeUnit} from '../life'
import WritingWorkshop from './WritingWorkshop.vue'
import {lifePrompts} from './lifePrompts'

const {unit}=defineProps<{unit:LifeUnit;draft:string;textReady:boolean}>()
const emit=defineEmits<{draft:[text:string];complete:[independent:boolean];hint:[];feedback:[text:string]}>()
const [task,frame,model,revision,min]=lifePrompts[unit.index]
const lesson={...unit,frame,revision,min,write:[task,model],checkpoint:(unit.index+1)%12===0}
</script>
<template>
  <WritingWorkshop :lesson="lesson" :draft="draft" :text-ready="textReady"
    @draft="emit('draft',$event)" @feedback="emit('feedback',$event)" @hint="emit('hint')" @complete="emit('complete',$event)"/>
</template>
