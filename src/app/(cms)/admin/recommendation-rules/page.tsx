"use client";
import React,{useCallback,useEffect,useState} from "react";
import {toast} from "sonner";
import {Button} from "@/components/ui/button";
import {Card,CardContent,CardDescription,CardHeader,CardTitle} from "@/components/ui/card";
import {Input} from "@/components/ui/input";
import {Textarea} from "@/components/ui/textarea";
import {Badge} from "@/components/ui/badge";
import {recommendationRulesApi,type RecommendationRule} from "@/lib/recommendation-rules-api";
const blank=()=>({name:"",metric:"chapter_accuracy",operator:"<",threshold:"50",minimum_questions:"5",message_templates:{en:"",am:"",om:""},action_type:"practice_set",priority:"100",active:true});
export default function RecommendationRulesPage(){
 const [rules,setRules]=useState<RecommendationRule[]>([]),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[editing,setEditing]=useState<number|null>(null),[form,setForm]=useState(blank()),[preview,setPreview]=useState<any>(null);
 const load=useCallback(async()=>{setLoading(true);try{const r:any=await recommendationRulesApi.list(),p=r?.data??r;setRules(Array.isArray(p?.data)?p.data:Array.isArray(p)?p:[])}catch(e:any){toast.error(e?.message||"Could not load rules")}finally{setLoading(false)}},[]);
 useEffect(()=>{load()},[load]);
 const reset=()=>{setEditing(null);setForm(blank())};
 const save=async(e:React.FormEvent)=>{e.preventDefault();setSaving(true);try{const payload={name:form.name.trim(),metric:form.metric.trim(),operator:form.operator,threshold:Number(form.threshold),minimum_questions:Number(form.minimum_questions),message_templates:Object.fromEntries(Object.entries(form.message_templates).filter(([,v])=>v.trim())),action_type:form.action_type,priority:Number(form.priority),active:form.active};if(!payload.name||!payload.metric||!Object.keys(payload.message_templates).length){toast.error("Name, metric and at least one language message are required");return}if(editing){await recommendationRulesApi.update(editing,payload as any);toast.success("Rule updated")}else{await recommendationRulesApi.create(payload as any);toast.success("Rule created")}reset();await load()}catch(e:any){toast.error(e?.message||"Could not save rule")}finally{setSaving(false)}};
 const edit=(r:RecommendationRule)=>{setEditing(r.id);setForm({name:r.name,metric:r.metric,operator:r.operator,threshold:String(r.threshold),minimum_questions:String(r.minimum_questions),message_templates:{en:r.message_templates?.en||"",am:r.message_templates?.am||"",om:r.message_templates?.om||""},action_type:r.action_type,priority:String(r.priority),active:r.active});setPreview(null)};
 const disable=async(id:number)=>{if(!window.confirm("Disable this rule? Existing recommendations remain unchanged."))return;try{await recommendationRulesApi.disable(id);toast.success("Rule disabled");await load()}catch(e:any){toast.error(e?.message||"Could not disable rule")}};
 const showPreview=async(id:number)=>{try{const r:any=await recommendationRulesApi.preview(id);setPreview(r?.data??r)}catch(e:any){toast.error(e?.message||"Preview failed")}};
 return <div className="space-y-6">
  <div><h1 className="text-2xl font-bold">Weekly recommendation rules</h1><p className="text-sm text-muted-foreground">Configure thresholds and multilingual messages used by the weekly recommendation engine.</p></div>
  <Card><CardHeader><CardTitle>{editing?"Edit rule":"Create rule"}</CardTitle><CardDescription>Rules are evaluated by the backend after a weekly report is generated.</CardDescription></CardHeader><CardContent>
   <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
    <label className="space-y-1 text-sm">Name<Input required value={form.name} onChange={e=>setForm(v=>({...v,name:e.target.value}))}/></label>
    <label className="space-y-1 text-sm">Metric<select className="h-10 w-full rounded-md border bg-background px-3" value={form.metric} onChange={e=>setForm(v=>({...v,metric:e.target.value}))}>{[["overall_score","Overall score"],["course_accuracy","Course accuracy"],["chapter_accuracy","Chapter accuracy"],["topic_accuracy","Topic accuracy"],["subtopic_accuracy","Subtopic accuracy"],["bloom_accuracy","Bloom-level accuracy"],["difficulty_accuracy","Difficulty accuracy"]].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    <label className="space-y-1 text-sm">Operator<select className="h-10 w-full rounded-md border bg-background px-3" value={form.operator} onChange={e=>setForm(v=>({...v,operator:e.target.value}))}>{["<","<=","=",">=",">"].map(x=><option key={x}>{x}</option>)}</select></label>
    <label className="space-y-1 text-sm">Threshold (%)<Input type="number" step="0.01" required value={form.threshold} onChange={e=>setForm(v=>({...v,threshold:e.target.value}))}/></label>
    <label className="space-y-1 text-sm">Minimum questions<Input type="number" min="1" required value={form.minimum_questions} onChange={e=>setForm(v=>({...v,minimum_questions:e.target.value}))}/></label>
    <label className="space-y-1 text-sm">Priority (lower first)<Input type="number" min="1" required value={form.priority} onChange={e=>setForm(v=>({...v,priority:e.target.value}))}/></label>
    <label className="space-y-1 text-sm">Action<select className="h-10 w-full rounded-md border bg-background px-3" value={form.action_type} onChange={e=>setForm(v=>({...v,action_type:e.target.value}))}><option value="practice_set">15-question practice</option><option value="short_note">Published short note</option></select></label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={e=>setForm(v=>({...v,active:e.target.checked}))}/> Active</label>
    <div className="grid gap-3 md:col-span-2 md:grid-cols-3">
     {(["en","am","om"] as const).map(lang=><label key={lang} className="space-y-1 text-sm">{lang==="en"?"English":lang==="am"?"Amharic":"Afaan Oromoo"} message<Textarea rows={3} value={form.message_templates[lang]} onChange={e=>setForm(v=>({...v,message_templates:{...v.message_templates,[lang]:e.target.value}}))}/></label>)}
    </div>
    <div className="flex gap-2 md:col-span-2"><Button type="submit" disabled={saving}>{saving?"Saving…":editing?"Save changes":"Create rule"}</Button>{editing&&<Button type="button" variant="outline" onClick={reset}>Cancel</Button>}</div>
   </form>
  </CardContent></Card>
  <Card><CardHeader><CardTitle>Configured rules</CardTitle><CardDescription>{rules.length} rules</CardDescription></CardHeader><CardContent>
   {loading?<p className="py-6 text-sm text-muted-foreground">Loading…</p>:!rules.length?<p className="py-6 text-sm text-muted-foreground">No rules configured.</p>:<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2 pr-3">Rule</th><th className="py-2 pr-3">Condition</th><th className="py-2 pr-3">Min. questions</th><th className="py-2 pr-3">Action</th><th className="py-2 pr-3">Status</th><th>Actions</th></tr></thead><tbody>{rules.map(r=><tr key={r.id} className="border-b last:border-0"><td className="py-3 pr-3 font-medium">{r.name}<div className="text-xs text-muted-foreground">Priority {r.priority}</div></td><td className="py-3 pr-3">{r.metric} {r.operator} {r.threshold}</td><td className="py-3 pr-3">{r.minimum_questions}</td><td className="py-3 pr-3">{r.action_type==="short_note"?"Short note":"Practice set"}</td><td className="py-3 pr-3"><Badge variant={r.active?"default":"secondary"}>{r.active?"Active":"Disabled"}</Badge></td><td className="py-3"><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={()=>edit(r)}>Edit</Button><Button size="sm" variant="outline" onClick={()=>showPreview(r.id)}>Preview</Button>{r.active&&<Button size="sm" variant="destructive" onClick={()=>disable(r.id)}>Disable</Button>}</div></td></tr>)}</tbody></table></div>}
  </CardContent></Card>
  {preview&&<Card><CardHeader><CardTitle>Rule preview</CardTitle><CardDescription>{preview.rule?.name}</CardDescription></CardHeader><CardContent><p className="mb-3 text-sm text-muted-foreground">{preview.note}</p><div className="grid gap-3 md:grid-cols-3">{Object.entries(preview.message_previews||{}).map(([k,v])=><div key={k} className="rounded border p-3"><p className="mb-1 text-xs font-semibold uppercase">{k}</p><p className="whitespace-pre-wrap text-sm">{String(v)}</p></div>)}</div></CardContent></Card>}
 </div>
}
