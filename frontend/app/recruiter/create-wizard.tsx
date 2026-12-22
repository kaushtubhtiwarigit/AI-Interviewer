"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, Check, CheckCheck, Code2, FileText, GripVertical, Info, LoaderCircle, LockKeyhole, Mail, MessageSquare, Minus, Plus, ShieldCheck, Trash2, Upload, X } from "lucide-react";
import { api, apiUrl } from "../api-client";
import { RecruiterTopbar, useRecruiterClock } from "./recruiter-ui";
import { autoBalance, blueprintIssue, durationOptions, experienceOptions, localDateTime, sectionColors, sectionRubric, templateBlueprint, type BlueprintInput, type BlueprintSection, type InterviewType } from "./blueprint";

type StreamSection = Omit<BlueprintSection,"id">;
type StreamEvent = {type: string; index?: number; section?: StreamSection; sections?: StreamSection[]; message?: string; source?: string; retrying?: boolean; cached?: boolean};
const blueprintCache = new Map<string,StreamSection[]>();
const pdfCache = new Map<string,string>();
const noSubscribe = () => () => {};
const getTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const emailValid = (value: string) => value.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const stepTitles = ["Select interview type", "Role details", "Review and invite"];
const stepDescriptions = ["Choose the conversation that fits your role.", "Tell us about the role. We’ll shape the interview around it.", "Make it your own, then send the candidate their invitation."];

export default function CreateWizard() {
  const router = useRouter();
  const now = useRecruiterClock();
  const [step,setStep] = useState(1);
  const [type,setType] = useState<InterviewType | null>(null);
  const [role,setRole] = useState("");
  const [description,setDescription] = useState("");
  const [level,setLevel] = useState("Fresher");
  const [duration,setDuration] = useState(15);
  const [github,setGithub] = useState(false);
  const [email,setEmail] = useState("");
  const [deadline,setDeadline] = useState("");
  const [sections,setSections] = useState<BlueprintSection[]>([]);
  const [touched,setTouched] = useState<Record<string,boolean>>({});
  const [error,setError] = useState("");
  const [generationStatus,setGenerationStatus] = useState("");
  const [generating,setGenerating] = useState(false);
  const [refined,setRefined] = useState<string[]>([]);
  const [submitting,setSubmitting] = useState(false);
  const [success,setSuccess] = useState<{email: string; role: string; deadline: string; link?: string} | null>(null);
  const [descriptionTab,setDescriptionTab] = useState("paste");
  const [file,setFile] = useState<File | null>(null);
  const [fileError,setFileError] = useState("");
  const [uploading,setUploading] = useState(false);
  const [draggingFile,setDraggingFile] = useState(false);
  const [dragTarget,setDragTarget] = useState<string | null>(null);
  const [announcement,setAnnouncement] = useState("");
  const timezone = useSyncExternalStore(noSubscribe,getTimezone,() => "Local time");
  const fileInput = useRef<HTMLInputElement>(null);
  const fileRequest = useRef<AbortController | null>(null);
  const generationRequest = useRef<AbortController | null>(null);
  const generationVersion = useRef(0);
  const generationLock = useRef(false);
  const sendingLock = useRef(false);
  const edits = useRef(new Map<string,Set<string>>());
  const idempotency = useRef<{body:string;key:string} | null>(null);
  const fileText = useRef("");
  useEffect(() => () => {fileRequest.current?.abort();generationRequest.current?.abort();},[]);
  const settings: BlueprintInput = {role:role.trim(),description:description.trim(),duration,experience:level,interview_type:type || "technical",github_required:type === "technical" && github};
  const validSettings = !!role.trim() && role.trim().length <= 200 && !!description.trim() && description.trim().length <= 30000 && !uploading;
  const issue = blueprintIssue(sections,duration);
  const minutes = sections.reduce((sum,section)=>sum+section.minutes,0);
  const marks = sections.reduce((sum,section)=>sum+section.marks,0);
  const validDeadline = !!deadline && Number.isFinite(Date.parse(deadline)) && Date.parse(deadline) > now;
  const canSend = !issue && emailValid(email) && validDeadline && !submitting;
  function blur(field: string) { setTouched(value => ({...value,[field]:true})); }
  function goTo(next: number) {
    if (submitting) return;
    if (next < 3) {
      generationRequest.current?.abort();generationVersion.current++;generationLock.current=false;
      setGenerating(false);
    }
    setError("");setStep(next);
  }
  function mark(id: string, field: string) {
    const fields = edits.current.get(id) || new Set<string>();fields.add(field);edits.current.set(id,fields);
  }
  function changeSection(id: string, field: "name"|"minutes"|"marks", value: string | number) {
    mark(id,field);
    setSections(current => current.map(section => {
      if(section.id !== id) return section;
      const changed = {...section,[field]:field === "name" ? value : Number(value),allotted_seconds:undefined};
      return {...changed,concepts:sectionRubric(changed)} as BlueprintSection;
    }));
  }
  function mergeSections(incoming: StreamSection[], index?: number) {
    setSections(current => current.map(section => {
      const sourceIndex = Number(section.id.replace("base-",""));
      if (!section.id.startsWith("base-") || (index !== undefined && sourceIndex !== index)) return section;
      const next = index === undefined ? incoming[sourceIndex] : incoming[0];
      if (!next) return section;
      const fields = edits.current.get(section.id);
      const merged = {...section,
        name:fields?.has("name") ? section.name : next.name,
        focus:fields?.has("name") ? section.focus : next.focus || section.focus,
        question_count:next.question_count || section.question_count,
      };
      return {...merged,concepts:sectionRubric(merged)};
    }));
  }
  async function generate(event?: React.FormEvent) {
    event?.preventDefault();
    if (!validSettings || !type || generationLock.current) {setTouched({role:true,description:true});return;}
    generationLock.current=true;
    generationRequest.current?.abort();
    const controller=new AbortController();generationRequest.current=controller;
    const version=++generationVersion.current;
    edits.current.clear();idempotency.current=null;setError("");setRefined([]);
    const cacheKey=JSON.stringify(settings);
    const cached=blueprintCache.get(cacheKey);
    setSections(templateBlueprint(settings));setStep(3);
    if (cached) {mergeSections(cached);setGenerating(false);setGenerationStatus("Blueprint ready · saved result");generationLock.current=false;return;}
    setGenerating(true);setGenerationStatus("Reading the job description");
    const watchdog=setTimeout(() => {if(version === generationVersion.current){setGenerating(false);setGenerationStatus("You can edit these sections");}},5500);
    try {
      const response=await fetch(apiUrl+"/blueprints/stream",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(settings),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});
      if(!response.ok || !response.body) throw new Error("The tailored blueprint is unavailable.");
      const reader=response.body.getReader();const decoder=new TextDecoder();let buffer="";
      const apply=(event:StreamEvent) => {
        if(version !== generationVersion.current || controller.signal.aborted) return;
        if(event.type === "section" && event.section && event.index !== undefined) {
          mergeSections([event.section],event.index);setRefined(values => [...new Set([...values,`base-${event.index}`])]);setGenerationStatus("Building sections");
        } else if(event.type === "ready" && event.sections) {
          mergeSections(event.sections);blueprintCache.set(cacheKey,event.sections);
          if(blueprintCache.size>25)blueprintCache.delete(blueprintCache.keys().next().value!);
          setRefined(event.sections.map((_,index)=>`base-${index}`));setGenerating(false);setGenerationStatus(event.source === "ai" ? "Blueprint tailored to your role" : "You can edit these sections");
        } else if(event.type === "fallback") {setGenerating(false);setGenerationStatus("You can edit these sections");}
        else if(event.type === "status" && event.message) setGenerationStatus(event.message);
      };
      while(true) {
        const result=await reader.read();buffer+=decoder.decode(result.value,{stream:!result.done});
        let end;
        while((end=buffer.indexOf("\n\n"))>=0) {
          const block=buffer.slice(0,end);buffer=buffer.slice(end+2);
          const data=block.split("\n").filter(line=>line.startsWith("data: ")).map(line=>line.slice(6)).join("\n");
          if(data) apply(JSON.parse(data));
        }
        if(result.done)break;
      }
    } catch {
      if(!controller.signal.aborted && version === generationVersion.current) setGenerationStatus("You can edit these sections");
    } finally {
      clearTimeout(watchdog);
      if(version === generationVersion.current){setGenerating(false);generationLock.current=false;}
    }
  }
  async function uploadDescription(selected: File) {
    fileRequest.current?.abort();
    setUploading(false);
    setFileError("");
    if(!/\.pdf$/i.test(selected.name) || (selected.type && selected.type !== "application/pdf")) {setFileError("Choose a PDF file.");return;}
    if(selected.size>5*1024*1024) {setFileError("This file is over 5 MB. Choose a smaller PDF.");return;}
    setFile(selected);setUploading(true);
    const controller=new AbortController();fileRequest.current=controller;
    const key=`${selected.name}:${selected.size}:${selected.lastModified}`;
    try {
      let text=pdfCache.get(key);
      if(text === undefined) {
        const body=new FormData();body.append("file",selected);
        const result=await api("/documents/pdf","recruiter",{method:"POST",body,signal:controller.signal,timeoutMs:20000});
        text=result.text;
        if(!text?.trim())throw new Error("No text was found in this PDF. Try a text-based PDF or paste the description.");
        pdfCache.set(key,text!);if(pdfCache.size>10)pdfCache.delete(pdfCache.keys().next().value!);
      }
      if(!controller.signal.aborted){fileText.current=text!;setDescription(text!);setTouched(value=>({...value,description:true}));}
    } catch(error) {if(!controller.signal.aborted)setFileError(error instanceof Error ? error.message : "Could not read the PDF. Try again or paste the description.");}
    finally {if(!controller.signal.aborted)setUploading(false);}
  }
  function removeFile() {fileRequest.current?.abort();setUploading(false);setFile(null);setFileError("");if(description===fileText.current)setDescription("");fileText.current="";}
  function moveSection(id: string, targetId: string) {
    setSections(current=>{
      const from=current.findIndex(section=>section.id===id),to=current.findIndex(section=>section.id===targetId);
      if(from<=0 || to<=0 || from>=current.length-1 || to>=current.length-1 || from===to)return current;
      const reordered=[...current];const [section]=reordered.splice(from,1);reordered.splice(to,0,section);
      setAnnouncement(`${section.name} moved to position ${to+1}`);return reordered;
    });setDragTarget(null);
  }
  function quickDeadline(days: number) {const date=new Date();date.setDate(date.getDate()+days);setDeadline(localDateTime(date));blur("deadline");}
  async function send(event: React.FormEvent) {
    event.preventDefault();setTouched(value=>({...value,email:true,deadline:true}));
    if(!canSend || sendingLock.current)return;
    sendingLock.current=true;setSubmitting(true);setError("");
    generationRequest.current?.abort();generationVersion.current++;generationLock.current=false;setGenerating(false);
    try {
      if(Date.parse(deadline)<=Date.now())throw new Error("Choose a future interview deadline.");
      const body=JSON.stringify({...settings,candidate_email:email.trim(),deadline:new Date(deadline).toISOString(),sections:sections.map(section=>({name:section.name.trim(),minutes:section.minutes,marks:section.marks,focus:section.focus,question_count:section.question_count,concepts:section.concepts,max_follow_ups:section.max_follow_ups,planned_questions:section.planned_questions,...(section.allotted_seconds ? {allotted_seconds:section.allotted_seconds} : {})}))});
      if(idempotency.current?.body!==body)idempotency.current={body,key:crypto.randomUUID()};
      const result=await api("/interviews","recruiter",{method:"POST",headers:{"Idempotency-Key":idempotency.current.key},body});
      setSuccess({email:email.trim(),role:role.trim(),deadline,link:result.development_link});
    } catch(error) {setError(error instanceof Error ? error.message : "Could not send the invitation. Your changes are saved on this screen.");}
    finally {sendingLock.current=false;setSubmitting(false);}
  }
  function another() {
    generationRequest.current?.abort();generationVersion.current++;edits.current.clear();idempotency.current=null;
    setSuccess(null);setType(null);setRole("");setDescription("");setLevel("Fresher");setDuration(15);setGithub(false);setEmail("");setDeadline("");setSections([]);setTouched({});setError("");setFile(null);setFileError("");setDescriptionTab("paste");setStep(1);
  }
  return <div className="rw-screen rw-wizard">
    <RecruiterTopbar/>
    {error && <div className="rw-inline-error rw-wizard-error" role="alert"><Info size={16}/>{error}<button type="button" className="rw-icon-button" aria-label="Dismiss error" onClick={()=>setError("")}><X size={15}/></button></div>}
    <main className="rw-wizard-container">
      <Link className="rw-back" href="/recruiter/dashboard"><ArrowLeft size={14}/>Back to interviews</Link>
      <ol className="rw-stepper" aria-label="Create interview steps">{["Interview type","Role details","Review and invite"].map((label,index)=><li className={step===index+1 ? "is-current" : step>index+1 || success ? "is-complete" : ""} key={label} aria-current={step===index+1 && !success ? "step" : undefined}><button type="button" disabled={index+1>step || !!success || submitting} onClick={()=>goTo(index+1)}><span className="rw-step-number">{step>index+1 || success ? <Check size={12}/> : index+1}</span>{label}</button></li>)}</ol>
      {!success && <div className="rw-step-heading"><h1>{stepTitles[step-1]}</h1><p>{stepDescriptions[step-1]}</p></div>}
      {success ? <div className="rw-success-wrap"><section className="rw-success-card" aria-label="Invitation confirmation"><span className="rw-success-icon"><CheckCheck size={26}/></span><h2>Interview invitation created</h2><p>Your interview is ready. The invitation is queued for delivery to the candidate.</p><dl className="rw-success-facts"><div><dt>Candidate</dt><dd>{success.email}</dd></div><div><dt>Role</dt><dd>{success.role}</dd></div><div><dt>Deadline</dt><dd>{new Date(success.deadline).toLocaleString()}<br/>{timezone}</dd></div></dl><div className="rw-success-actions"><Link className="rw-button rw-button-dark" href="/recruiter/dashboard">Back to interviews<ArrowRight size={15}/></Link><button type="button" className="rw-button rw-button-light" onClick={another}><Plus size={14}/>Create another</button></div>{success.link && <a className="rw-development-link" href={success.link}>Open development invitation</a>}</section></div> : <>
      {step===1 && <div className="rw-step-body" key="type"><div className="rw-type-grid" role="group" aria-label="Interview type">{([ ["technical","Technical Interview",Code2,"Concepts, projects and an optional GitHub profile."], ["non-technical","Non-Technical Interview",MessageSquare,"Communication, situations and role fit."] ] as const).map(([value,label,Icon,copy])=><button type="button" key={value} className={`rw-type-card ${type===value ? "is-selected" : ""}`} aria-pressed={type===value} onClick={()=>{setType(value);if(value!=="technical")setGithub(false);}}><span className="rw-type-icon"><Icon size={25} strokeWidth={1.6}/></span><span className="rw-selection-check"><Check size={13}/></span><h2>{label}</h2><p>{copy}</p></button>)}</div></div>}
      {step===2 && <form id="rw-config-form" className="rw-step-body" key="configuration" onSubmit={generate} noValidate><div className="rw-config-grid"><section className="rw-form-card" aria-label="Role configuration">
        <div className="rw-field"><label htmlFor="rw-role">Job role</label><input id="rw-role" className="rw-input" required maxLength={200} value={role} onChange={event=>setRole(event.target.value)} onBlur={()=>blur("role")} placeholder="e.g. Full Stack Developer" aria-invalid={touched.role && !role.trim()} aria-describedby={touched.role && !role.trim() ? "rw-role-error" : undefined}/>{touched.role && !role.trim() && <span id="rw-role-error" className="rw-field-error">Enter a job role.</span>}</div>
        <div className="rw-field"><span id="rw-level-label">Experience level</span><div className="rw-chips" role="group" aria-labelledby="rw-level-label">{experienceOptions.map(option=><button type="button" key={option} aria-pressed={level===option} className={level===option ? "is-selected" : ""} onClick={()=>setLevel(option)}>{option}</button>)}</div></div>
        <div className="rw-field"><span id="rw-duration-label">Interview duration</span><div className="rw-chips" role="group" aria-labelledby="rw-duration-label">{durationOptions.map(option=><button type="button" key={option} aria-pressed={duration===option} className={duration===option ? "is-selected" : ""} onClick={()=>setDuration(option)}>{option} min</button>)}</div></div>
        {type==="technical" && <div className="rw-toggle-field"><button className="rw-toggle" type="button" role="switch" aria-checked={github} aria-label="Request GitHub profile from the candidate" onClick={()=>setGithub(value=>!value)}><span/></button><div><strong>Request GitHub profile from the candidate</strong><small>Add a discussion of their selected public projects to the interview.</small></div></div>}
      </section><section className="rw-form-card rw-description-card" aria-label="Job description"><div className="rw-description-header"><label htmlFor={descriptionTab==="paste" ? "rw-description" : "rw-pdf"}>Job description</label><div className="rw-tabs" role="tablist" aria-label="Job description source"><button type="button" role="tab" id="rw-paste-tab" aria-selected={descriptionTab==="paste"} aria-controls="rw-description-panel" onClick={()=>setDescriptionTab("paste")}>Paste text</button><button type="button" role="tab" id="rw-upload-tab" aria-selected={descriptionTab==="upload"} aria-controls="rw-description-panel" onClick={()=>setDescriptionTab("upload")}>Upload PDF</button></div></div>
      {descriptionTab==="paste" ? <textarea id="rw-description" className="rw-input" aria-label="Job description" required maxLength={30000} value={description} onChange={event=>setDescription(event.target.value)} onBlur={()=>blur("description")} placeholder="Describe the responsibilities, skills and experience you’re looking for…" aria-invalid={touched.description && !description.trim()}/> : <><input id="rw-pdf" ref={fileInput} className="rw-file-input" type="file" accept=".pdf,application/pdf" aria-label="Upload job description PDF" onChange={event=>{const selected=event.target.files?.[0];event.currentTarget.value="";if(selected)void uploadDescription(selected);}}/><div id="rw-description-panel" role="tabpanel" aria-labelledby="rw-upload-tab" className={`rw-upload-drop ${draggingFile ? "is-dragging" : ""}`} tabIndex={0} onKeyDown={event=>{if(event.key==="Enter" || event.key===" "){event.preventDefault();fileInput.current?.click();}}} onClick={()=>fileInput.current?.click()} onDragOver={event=>{event.preventDefault();setDraggingFile(true);}} onDragLeave={()=>setDraggingFile(false)} onDrop={event=>{event.preventDefault();setDraggingFile(false);const selected=event.dataTransfer.files[0];if(selected)void uploadDescription(selected);}}><Upload size={28} strokeWidth={1.4}/><strong>Drop a PDF here or <em>browse</em>, up to 5 MB</strong><small>We’ll extract the job description in the background.</small></div>{file && <div className="rw-file-card"><FileText size={23}/><div><strong>{file.name}</strong><small>{(file.size/1024).toFixed(1)} KB · {uploading ? "Reading PDF…" : fileError ? "Could not read PDF" : "Text extracted"}</small></div><button type="button" onClick={removeFile}>Remove</button></div>}{fileError && <span className="rw-field-error" role="alert">{fileError}</span>}</>}
      <div className="rw-description-footer"><span>{uploading ? "Reading the PDF…" : file && description ? "PDF text ready to use" : "Be specific. A clear role makes a better interview."}</span><span aria-live="polite">{description.length.toLocaleString()} / 30,000</span></div>{touched.description && !description.trim() && <span className="rw-field-error">Add a job description or upload a PDF.</span>}
      </section></div></form>}
      {step===3 && <form id="rw-invite-form" className="rw-step-body" key="review" onSubmit={send} noValidate><div className="rw-review-grid"><section className="rw-blueprint-card" aria-label="Interview blueprint"><div className="rw-blueprint-heading"><div><h2>Interview blueprint</h2><p>Adjust the conversation. Keep the totals in balance.</p></div><span className={`rw-blueprint-status ${generating ? "is-loading" : ""}`} role="status">{generating ? <LoaderCircle size={12}/> : <Check size={12}/>}<span>{generationStatus}</span></span></div><div className="rw-section-labels" aria-hidden="true"><span/><span>Section</span><span>Minutes</span><span>Marks</span><span/></div><div className="rw-section-list">{sections.map((section,index)=>{
        const locked=index===0 || index===sections.length-1;
        return <div className={`rw-section-row ${locked ? "is-locked" : ""} ${refined.includes(section.id) ? "rw-highlight" : ""} ${dragTarget===section.id ? "is-drop-target" : ""}`} key={section.id} data-section-id={section.id} onDragOver={event=>{if(!locked){event.preventDefault();setDragTarget(section.id);}}} onDragLeave={()=>setDragTarget(null)} onDrop={event=>{event.preventDefault();moveSection(event.dataTransfer.getData("text/rw-section"),section.id);}}>
        {locked ? <LockKeyhole size={13} className="rw-lock-icon" aria-label="Locked section"/> : <button className="rw-drag-handle" type="button" draggable={!submitting} aria-label={`Reorder ${section.name}`} title="Drag to reorder. Use arrow keys to move." disabled={submitting} onDragStart={event=>{event.dataTransfer.setData("text/rw-section",section.id);event.dataTransfer.effectAllowed="move";}} onDragEnd={()=>setDragTarget(null)} onKeyDown={event=>{if(event.key==="ArrowUp" || event.key==="ArrowDown"){event.preventDefault();const target=sections[index+(event.key==="ArrowUp" ? -1 : 1)];if(target)moveSection(section.id,target.id);}}}><GripVertical size={16}/></button>}
        <div className="rw-section-name"><input aria-label={`Section name ${index+1}`} value={section.name} maxLength={100} disabled={locked || submitting} onChange={event=>changeSection(section.id,"name",event.target.value)}/><small title={section.focus}>{section.focus || "Define the focus for this conversation."}</small></div><div className="rw-number-stepper"><button type="button" aria-label={`Decrease minutes for ${section.name}`} disabled={submitting || section.minutes<=1} onClick={()=>changeSection(section.id,"minutes",section.minutes-1)}><Minus size={10}/></button><input className="rw-number-input" type="number" min={1} step={1} aria-label={`Minutes for ${section.name}`} value={section.minutes || ""} disabled={submitting} onChange={event=>changeSection(section.id,"minutes",event.target.value)}/><button type="button" aria-label={`Increase minutes for ${section.name}`} disabled={submitting} onClick={()=>changeSection(section.id,"minutes",section.minutes+1)}><Plus size={10}/></button></div><input className="rw-number-input" type="number" min={0} max={100} step={1} aria-label={`Marks for ${section.name}`} value={section.marks || (locked ? 0 : "")} disabled={locked || submitting} onChange={event=>changeSection(section.id,"marks",event.target.value)}/>{locked ? <span/> : <button type="button" className="rw-icon-button" aria-label={`Remove ${section.name}`} disabled={submitting || sections.length<=3} onClick={()=>setSections(values=>values.filter(value=>value.id!==section.id))}><Trash2 size={13}/></button>}</div>;
      })}</div><button type="button" className="rw-add-section" disabled={submitting || sections.length>=Math.min(20,duration)} onClick={()=>setSections(current=>{const newSection={id:crypto.randomUUID(),name:"New section",minutes:1,marks:0,focus:"",question_count:1,concepts:[],max_follow_ups:1,planned_questions:[]};return [...current.slice(0,-1),newSection,current[current.length-1]];})}><Plus size={14}/>Add section</button><span className="rw-sr-only" aria-live="polite">{announcement}</span></section>
      <aside className="rw-summary-card" aria-label="Invitation summary"><div><h2>Your interview, at a glance</h2><div className="rw-summary-meta"><span>{type==="technical" ? "Technical" : "Non-technical"}</span><span>{duration} minutes</span><span>{level}</span></div></div><Allocation title="Time allocation" total={minutes} target={duration} unit="minutes" sections={sections} field="minutes"/><Allocation title="Marks distribution" total={marks} target={100} unit="marks" sections={sections} field="marks"/>
      {issue ? <div className="rw-balance-message" role="status"><Info size={13}/><span>{issue}</span><button type="button" disabled={submitting} onClick={()=>{sections.forEach(section=>{mark(section.id,"minutes");mark(section.id,"marks");});setSections(current=>autoBalance(current,duration));}}>Auto-balance</button></div> : <span className="rw-totals-valid"><Check size={12}/>All allocations are balanced</span>}
      <div className="rw-summary-fields"><div className="rw-field"><label htmlFor="rw-email">Candidate email</label><input id="rw-email" className="rw-input" type="email" required maxLength={320} placeholder="candidate@example.com" value={email} onChange={event=>setEmail(event.target.value)} onBlur={()=>blur("email")} disabled={submitting} aria-invalid={touched.email && !emailValid(email)}/>{touched.email && !emailValid(email) && <span className="rw-field-error">Enter a valid candidate email.</span>}</div><div className="rw-field"><div className="rw-field-label-row"><label className="rw-field-label" htmlFor="rw-deadline">Interview deadline</label><small title={timezone}>{timezone}</small></div><input id="rw-deadline" className="rw-input" type="datetime-local" required value={deadline} onChange={event=>setDeadline(event.target.value)} onBlur={()=>blur("deadline")} disabled={submitting} aria-invalid={touched.deadline && !validDeadline}/><div className="rw-chips rw-deadline-chips" role="group" aria-label="Quick deadline">{[3,5,7].map(days=><button type="button" key={days} disabled={submitting} onClick={()=>quickDeadline(days)}>{days} days</button>)}</div>{touched.deadline && !validDeadline && <span className="rw-field-error">Choose a future interview deadline.</span>}</div></div>
      <button className="rw-button rw-button-lime" type="submit" disabled={!canSend}>{submitting ? <LoaderCircle size={15} className="rw-spinning"/> : <Mail size={15}/>} {submitting ? "Sending invitation…" : "Send interview invitation"}{!submitting && <ArrowRight size={14}/>}</button><p className="rw-send-caption">One invitation. A thoughtful first conversation.</p></aside></div></form>}
      <footer className="rw-action-bar"><button className="rw-button rw-button-ghost" type="button" disabled={submitting} onClick={()=>step>1 ? goTo(step-1) : router.push("/recruiter/dashboard")}><ArrowLeft size={14}/>Back</button><div className="rw-action-right"><span className="rw-action-hint">{step===1 ? "A good interview starts with the right format." : step===2 ? "You can edit every section before inviting." : "Your changes stay with this interview."}</span>{step===1 ? <button type="button" className="rw-button rw-button-dark" disabled={!type} onClick={()=>goTo(2)}>Next<ArrowRight size={14}/></button> : step===2 ? <button className="rw-button rw-button-dark" type="submit" form="rw-config-form" disabled={!validSettings || uploading}>{uploading ? <LoaderCircle size={14}/> : <ShieldCheck size={15}/>}Generate blueprint<ArrowRight size={14}/></button> : <span className="rw-valid-check"><ShieldCheck size={14}/>Review before you invite</span>}</div></footer>
      </>}
    </main>
  </div>;
}

function Allocation({title,total,target,unit,sections,field}: {title:string;total:number;target:number;unit:string;sections:BlueprintSection[];field:"minutes"|"marks"}) {
  return <div className="rw-allocation"><div className="rw-allocation-heading"><span>{title}</span><small>Total <strong>{total}/{target}</strong> {unit}</small></div><div className="rw-allocation-track" role="img" aria-label={`${title}: ${total} of ${target} ${unit}`}>{sections.map((section,index)=><span key={section.id} style={{flexGrow:Math.max(0,section[field]),background:sectionColors[index%sectionColors.length]}} title={`${section.name}: ${section[field]} ${unit}`}/>)}</div></div>;
}
