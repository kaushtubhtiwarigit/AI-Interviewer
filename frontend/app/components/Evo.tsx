"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, X } from "lucide-react";
import { api, ApiError } from "../api-client";
import { loginDestination, type UserRole } from "../return-to";
import "./Evo.css";

type User = { name?: string; role: UserRole };
type Assignment = { id: string; deadline: string; status: string };
type Context = { kind: "loading" | "visitor" | "ready" | "error"; user?: User; target?: string; assigned?: boolean; completed?: boolean };
function intent(path: string): UserRole {
 return path.startsWith("/recruiter") || (path === "/auth" && new URLSearchParams(window.location.search).get("role") === "recruiter") ? "recruiter" : "candidate";
}
export default function Evo({ inline = false }: { inline?: boolean }) {
 const path = usePathname();
 if ((!inline && path === "/") || path.startsWith("/candidate/interview/") || path === "/preview/interview" || path === "/preview/recruiter") return null;
 return <Companion key={path} inline={inline} path={path} />;
}
function Companion({ inline, path }: { inline: boolean; path: string }) {
 const router = useRouter();
 const [context, setContext] = useState<Context>({kind:"loading"});
 const [dismissed, setDismissed] = useState(path.startsWith("/recruiter") || path.startsWith("/candidate"));
 const [reminder, setReminder] = useState("");
 const [busy, setBusy] = useState(false);
 const [bounce, setBounce] = useState(false);
 const creature = useRef<HTMLButtonElement>(null);
 const lock = useRef(false);
 const mounted = useRef(true);
 const request = useRef<Promise<Context> | null>(null);
 const controller = useRef<AbortController | null>(null);
 const navigationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
 const bounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
 const resolve = useCallback((): Promise<Context> => {
  if (request.current) return request.current;
  const abort = new AbortController();
  controller.current = abort;
  const operation = async (): Promise<Context> => {
   try {
    const user: User = await api("/auth/me", "candidate", {signal:abort.signal});
    if (user.role === "recruiter") return {kind:"ready", user, target:"/recruiter/dashboard"};
    if (user.role !== "candidate") return {kind:"error"};
    const assignments: Assignment[] = await api("/interviews", "candidate", {signal:abort.signal});
    const available = assignments.filter(i => i.status !== "completed" && Date.parse(i.deadline) > Date.now()).sort((a,b) => Number(b.status === "in_progress") - Number(a.status === "in_progress") || Date.parse(a.deadline) - Date.parse(b.deadline));
    const next = available[0];
    return {kind:"ready", user, assigned:!!next, completed:!next && assignments.some(i=>i.status === "completed"), target:next ? `/candidate/interview/${next.id}/${next.status === "in_progress" ? "room" : "setup"}` : "/candidate/dashboard"};
   } catch (error) {
    if (error instanceof ApiError && error.status === 401) return {kind:"visitor"};
    return {kind:"error"};
   }
  };
  const pending: Promise<Context> = operation().then(next => { if (mounted.current && !abort.signal.aborted) setContext(next); return next; }).finally(()=>{if(request.current === pending) request.current=null;});
  request.current = pending;
  return pending;
 }, []);
 useEffect(() => {
  mounted.current = true;
  const refresh = () => {if (!document.hidden && !lock.current) void resolve();};
  void resolve();
  window.addEventListener("focus",refresh);
  window.addEventListener("pageshow",refresh);
  document.addEventListener("visibilitychange",refresh);
  const interval = window.setInterval(refresh, 60000);
  return () => {mounted.current=false;controller.current?.abort();request.current=null;window.clearInterval(interval);window.removeEventListener("focus",refresh);window.removeEventListener("pageshow",refresh);document.removeEventListener("visibilitychange",refresh);if(navigationTimer.current)clearTimeout(navigationTimer.current);if(bounceTimer.current)clearTimeout(bounceTimer.current);};
 },[resolve]);
 useEffect(()=>{
  const follow = (event:PointerEvent)=>{
   if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
   const node=creature.current;if(!node)return;
   const box=node.getBoundingClientRect();
   node.style.setProperty("--eye-x",`${Math.max(-5,Math.min(5,(event.clientX-box.x-box.width/2)/45))}px`);
   node.style.setProperty("--eye-y",`${Math.max(-4,Math.min(4,(event.clientY-box.y-box.height/2)/55))}px`);
  };
  window.addEventListener("pointermove",follow,{passive:true});return()=>window.removeEventListener("pointermove",follow);
 },[]);
 async function activate() {
  if(lock.current)return;
  lock.current=true;setBusy(true);setBounce(true);setDismissed(false);
  bounceTimer.current=setTimeout(()=>setBounce(false),500);
  const next=await resolve();
  if(!mounted.current)return;
  if(next.kind==="error" || next.kind==="loading"){lock.current=false;setBusy(false);return;}
  const role=context.user?.role || intent(path);
  const target=next.kind==="visitor" ? loginDestination(role, context.target) : next.target!;
  setReminder(next.kind==="visitor" ? "Hold on! Let's get you logged in first so we can begin your interview." : next.user?.role==="recruiter" ? "Let's open your hiring workspace." : "Yay! Let's get started. Ready?");
  navigationTimer.current=setTimeout(()=>{
   if(!mounted.current)return;
   if(target.split("?")[0]===path){router.replace(target);router.refresh();lock.current=false;setBusy(false);}else router.push(target);
  },250);
 }
 const name=context.user?.name?.trim().split(/\s+/)[0];
 const recruiter=context.user?.role==="recruiter";
 const message=reminder || (context.kind==="loading" ? "Just a second! Let me get things ready..." : context.kind==="error" ? "I couldn't check your session. Let's try again." : context.kind==="visitor" ? "Hey there! 👋 I'm Evo. Want to experience an AI-powered interview? Let's get you started!" : recruiter ? "Hey! Ready to find your next great hire?" : context.assigned ? `${name ? `Hey ${name}! ` : ""}Your interview is waiting for you! Shall we begin?` : context.completed ? `${name ? `Hey ${name}! ` : ""}Your interview is complete! You can revisit your completed interviews from your dashboard.` : `${name ? `Hey ${name}! ` : "Hey! "}Great to see you again! Ready to put your skills to the test?`);
 const label=context.kind==="loading" ? "Checking your session..." : context.kind==="error" ? "Try again" : context.kind==="visitor" ? `Login to ${path.startsWith("/recruiter") || path==="/auth" ? "continue" : "start an interview"}` : recruiter ? "Open recruiter dashboard" : context.completed ? "View completed interviews" : "Let's take an interview";
 return <aside className={`evo ${inline ? "evo-inline" : "evo-floating"} ${path.startsWith("/recruiter") || path.startsWith("/candidate") ? "evo-recruiter" : ""}`} aria-label="Evo interview companion">
  {!dismissed && <div className="evo-dialogue">
   <button className="evo-dismiss" aria-label="Dismiss Evo dialogue" onClick={()=>setDismissed(true)}><X size={14} /></button>
   <span className="evo-name">EVO / YOUR INTERVIEW COMPANION</span>
   <p role="status">{message}</p>
   <button className="evo-action" onClick={activate} disabled={busy || context.kind==="loading"}>{busy ? "Getting things ready..." : label}<ArrowRight size={14} aria-hidden="true" /></button>
  </div>}
  <button ref={creature} className={`evo-creature ${bounce ? "evo-clicked" : ""}`} onClick={path.startsWith("/recruiter") ? () => setDismissed(value => !value) : activate} onPointerEnter={()=>{if(!path.startsWith("/recruiter"))setDismissed(false);}} onFocus={()=>{if(!path.startsWith("/recruiter"))setDismissed(false);}} disabled={busy || context.kind==="loading"} aria-label="Ask Evo to guide me" aria-busy={busy}>
   <span className="evo-body"><span className="evo-eyes"><i /><i /></span><span className="evo-smile" /></span><span className="evo-shadow" />
  </button>
 </aside>;
}
