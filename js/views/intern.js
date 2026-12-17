/* Intern project task checklist. */
export function createIntern(ctx) {
  const { state, esc, icon } = ctx;
  const render = () => ctx.render();
  const groups = [
    {
      title: "Planning and interface",
      tasks: [
        "Review original Excel fields and formulas",
        "Refine responsive interface and navigation",
      ],
    },
    {
      title: "Bookings and rooms",
      tasks: [
        "Implement booking lifecycle",
        "Prevent room booking overlaps",
        "Validate nationality, residency and guest counts",
        "Implement room rates and billing",
      ],
    },
    {
      title: "Records and reports",
      tasks: [
        "Automate daily records and month-end carryover",
        "Validate monthly statistics",
        "Recreate DAE2 official format",
        "Recreate DAE-1B official format",
        "Implement report exports",
      ],
    },
    {
      title: "Release and support",
      tasks: [
        "Add authentication and audit trail",
        "Test booking and reporting edge cases",
        "Prepare documentation and final demo",
      ],
    },
  ];
  const tasks = groups.flatMap((group) => group.tasks);
  if (!state.internTasks || typeof state.internTasks !== "object") state.internTasks = {};

  function internView() {
    const approved = tasks.filter((_, index) => state.internTasks[index]).length;
    const progress = tasks.length ? (100 * approved) / tasks.length : 0;
    const sections = groups.map((group) => {
      const start = tasks.indexOf(group.tasks[0]);
      return `<section class="panel intern-task-group"><div class="intern-task-group-head"><h3>${esc(group.title)}</h3><span>${group.tasks.filter((_, index) => state.internTasks[start + index]).length} of ${group.tasks.length} complete</span></div>${group.tasks.map((task, index) => {
        const taskIndex = start + index, done = !!state.internTasks[taskIndex];
        return `<label class="intern-task-row ${done ? "done" : ""}"><input type="checkbox" data-intern-task="${taskIndex}" ${done ? "checked" : ""}><span class="intern-task-check">${icon("check", "sm")}</span><span class="intern-task-label">${esc(task)}</span></label>`;
      }).join("")}</section>`;
    }).join("");

    return `<div class="intern-view"><section class="panel intern-summary"><div class="intern-summary-top"><div><span class="intern-overline">PROJECT TRACKER</span><h2>Management validation checklist</h2><p>Track the remaining work for the Paurido Inn booking system.</p></div><div class="intern-progress-count"><strong>${approved}<span> / ${tasks.length}</span></strong><small>tasks approved</small></div></div><div class="intern-progress-track" role="progressbar" aria-label="Project task completion" aria-valuemin="0" aria-valuemax="${tasks.length}" aria-valuenow="${approved}"><span style="width:${progress}%"></span></div><div class="intern-progress-caption"><span>${approved === tasks.length ? "All project tasks are complete." : `${tasks.length - approved} tasks remaining`}</span><strong>${Math.round(progress)}%</strong></div></section><div class="intern-task-groups">${sections}</div></div>`;
  }

  function updateTask(input) {
    const index = Number(input.dataset.internTask);
    if (!Number.isInteger(index) || index < 0 || index >= tasks.length) return;
    state.internTasks[index] = input.checked;
    ctx.save();
    render();
  }

  return { internView, updateTask };
}
