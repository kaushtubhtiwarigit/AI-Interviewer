"use client";
import RecruiterBoard, {type RecruiterInterview} from "../../recruiter/dashboard-board";
import { Suspense, useState } from "react";

const samples = [
  ["Ananya Rao","Backend Engineer","in_progress",null],
  ["Rohit Verma","Frontend Developer","not_started",null],
  ["Sneha Iyer","Data Analyst","invited",null],
  ["Karan Mehta","Backend Engineer","invited",null],
  ["Priya Nair","Backend Engineer","completed","proceed"],
  ["Deepak Singh","Frontend Developer","completed","do_not_proceed"],
  ["Meera Joshi","Data Analyst","completed","proceed"],
  ["Arjun Kapoor","Backend Engineer","completed","on_hold"],
  ["Neha Bose","Backend Engineer","completed",null],
  ["Vikram Tiwari","Frontend Developer","completed",null],
  ["Isha Gupta","Data Analyst","completed",null],
  ["Sahil Bansal","Backend Engineer","completed",null],
];
function fixtures(): RecruiterInterview[] {
  return samples.map(([name,role,status,decision],index)=>({
    id:`11111111-1111-4111-8111-${String(index+1).padStart(12,"0")}`,
    candidate_name:name!,candidate_email:name!.toLowerCase().replace(" ",".")+"@example.com",role:role!,status:status!,decision,
    type:"technical",duration:15,report_ready:status==="completed",report_status:status==="completed" ? "ready" : undefined,
    deadline:new Date(Date.now()+(index+2)*86400000).toISOString(),
    reviewed_at:new Date(Date.now()-(index-3)*86400000).toISOString(),
    finished_at:new Date(Date.now()-Math.max(0,index-10)*86400000).toISOString(),
  }));
}

function RecruiterPreviewContent() {
  // The preview is deliberately separate from the authenticated dashboard.
  const [items] = useState(fixtures);
  return <RecruiterBoard fixtures={items}/>;
}

export default function RecruiterPreview() {
  return <Suspense fallback={<div className="rw-screen"/>}><RecruiterPreviewContent/></Suspense>;
}
