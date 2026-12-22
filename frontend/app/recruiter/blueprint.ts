export type InterviewType = "technical" | "non-technical";
export type Concept = {name: string; marks: number; critical?: boolean};
export type BlueprintSection = {
  id: string; name: string; minutes: number; marks: number; focus: string;
  question_count: number; concepts: Concept[]; max_follow_ups: number;
  planned_questions: string[]; allotted_seconds?: number | null;
};
export type BlueprintInput = {role: string; description: string; duration: number; experience: string; interview_type: InterviewType; github_required: boolean};
export const experienceOptions = ["Fresher", "Mid-Level", "Senior"];
export const durationOptions = [5, 10, 15, 20, 30];
export const sectionColors = ["#C4CCB9", "#CDF564", "#7B9D68", "#B0C8A0", "#9BBA79", "#D8DCCF"];

export function sectionRubric(section: Pick<BlueprintSection,"name"|"focus"|"marks">): Concept[] {
  const marks = Math.max(0, Math.round(section.marks));
  if (!marks) return [];
  const amounts = [Math.floor(marks * .4), Math.floor(marks * .3)];
  amounts.push(marks - amounts[0] - amounts[1]);
  return [section.focus || `Practical application of ${section.name}`, `Reasoning and trade-offs in ${section.name}`, `Verification and examples for ${section.name}`].map((name,index) => ({name:name.slice(0,200),marks:amounts[index],critical:false})).filter(concept => concept.marks > 0);
}

export function templateBlueprint(input: BlueprintInput): BlueprintSection[] {
  const middle = input.duration - 2;
  const first = Math.max(1, Math.round(middle * .6));
  const allocations = input.duration === 5 ? [[middle,100]] : [[first,60],[middle-first,40]];
  const base = (id: string,name: string,minutes: number,marks: number,focus: string): BlueprintSection => {
    const section = {id,name,minutes,marks,focus,question_count:marks ? Math.max(1,Math.round(minutes/1.5)) : 1,concepts:[] as Concept[],max_follow_ups:marks ? 1 : 0,planned_questions:[]};
    section.concepts = sectionRubric(section);
    return section;
  };
  return [base("base-0","Introduction",1,0,"Relevant experience and a brief introduction."), ...allocations.map(([minutes,marks],index) => {
    const name = index === 0 ? `${input.role} fundamentals`.slice(0,100) : input.interview_type === "technical" ? input.github_required ? "Project and GitHub discussion" : "Projects and practical problem solving" : "Communication and role scenarios";
    return base(`base-${index+1}`,name,minutes,marks,`Apply ${name.toLowerCase()} at the ${input.experience} level.`.slice(0,300));
  }),base(`base-${allocations.length+1}`,"Closing",1,0,"Thank the candidate and explain next steps.")];
}

function allocate(total: number, weights: number[], minimum = 0) {
  const spare = total - minimum * weights.length;
  if (spare < 0) return weights.map(() => minimum);
  const sum = weights.reduce((a,b) => a+Math.max(0,b),0);
  const exact = weights.map(value => spare * (sum ? Math.max(0,value)/sum : 1/weights.length));
  const values = exact.map(value => Math.floor(value)+minimum);
  let rest = total - values.reduce((a,b)=>a+b,0);
  const order = exact.map((value,index)=>({index,fraction:value-Math.floor(value)})).sort((a,b)=>b.fraction-a.fraction);
  for (let i=0; rest>0; i++,rest--) values[order[i % order.length].index]++;
  return values;
}

export function autoBalance(sections: BlueprintSection[], duration: number) {
  const middle = sections.slice(1,-1);
  const minutes = allocate(duration-2,middle.map(section => section.minutes),1);
  const marks = allocate(100,middle.map(section => section.marks));
  return sections.map((section,index) => {
    const changed = {...section,minutes:index === 0 || index === sections.length-1 ? 1 : minutes[index-1],marks:index === 0 || index === sections.length-1 ? 0 : marks[index-1],allotted_seconds:undefined};
    return {...changed,concepts:sectionRubric(changed)};
  });
}

export function localDateTime(date: Date) {
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}

export function blueprintIssue(sections: BlueprintSection[], duration: number) {
  if (sections.length < 3 || sections.length > 20) return "Add at least one scored section, with Introduction and Closing.";
  if (sections.some(section => !section.name.trim() || section.name.length > 100 || !Number.isInteger(section.minutes) || section.minutes < 1 || !Number.isInteger(section.marks) || section.marks < 0 || section.marks > 100)) return "Use a section name, positive whole minutes and whole marks between 0 and 100.";
  if (sections[0].name !== "Introduction" || sections.at(-1)?.name !== "Closing" || sections[0].marks !== 0 || sections.at(-1)?.marks !== 0) return "Introduction and Closing must remain unscored.";
  const minutes = sections.reduce((sum,section)=>sum+section.minutes,0);
  const marks = sections.reduce((sum,section)=>sum+section.marks,0);
  if (minutes !== duration) return minutes < duration ? `${duration-minutes} minute${duration-minutes === 1 ? "" : "s"} unallocated` : `${minutes-duration} minute${minutes-duration === 1 ? "" : "s"} over the duration`;
  if (marks !== 100) return marks < 100 ? `${100-marks} marks unallocated` : `${marks-100} marks over the total`;
  return "";
}
