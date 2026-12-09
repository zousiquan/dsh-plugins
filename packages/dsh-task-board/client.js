/**
 * Browser half of dsh-task-board.
 *
 * Surfaces (all through existing host slots, theme tokens only):
 *  - sidebar.panellist entry + main keyed page: the kanban board (planned /
 *    active / done), archive view, task detail (task-file preview + linked
 *    sessions with titles + status history), create / organize-and-archive dialogs
 *  - conversation.input.dock: per-session cards — task draft confirmation with
 *    inline edit, one-time link suggestion, idle sedimentation suggestion
 *  - sidebar.session.row.trailing: a small mark on sessions linked to a task
 *
 * All state lives in the Host half; this file only reads /api/task-board/*
 * through the Connection bridge (page transport carrier when present) and
 * keeps a shared 8s-refreshed snapshot store for the row marks and pages.
 */
window.__ModuleLoader__.load({
  id: 'dsh-task-board',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback } = React;

    const NS = 'taskBoard';
    const PANEL_ID = 'task-board';

    const zh = {
      panel: '任务看板',
      title: '任务看板',
      subtitle: '任务是一等公民 · 会话可选关联 · 完结后整理归档',
      search: '搜索任务 / 描述…',
      newTask: '＋ 新建任务',
      archiveEntry: '归档',
      backBoard: '返回看板',
      colPlanned: '计划中',
      colActive: '进行中',
      colDone: '已完结',
      archivedView: '归档区',
      sessions: '{n} 个会话',
      noSessions: '0 个会话',
      updated: '沉淀更新于 {t}',
      created: '创建于 {t}',
      archivedAt: '归档于 {t}',
      newSession: '＋ 基于任务新建会话',
      detail: '详情',
      restore: '恢复',
      organize: '整理并归档',
      finishOnly: '仅完结',
      finish: '✓ 完结',
      cancel: '取消',
      createTitle: '新建任务',
      fieldTitle: '标题',
      fieldDesc: '描述（预填任务文件目标区）',
      fieldRepo: '代码仓库（可选，绝对路径）',
      repoHint: '留空则不绑定代码仓库，基于任务新建会话用默认工作区；会记住上次选择',
      noRepo: '无代码仓库',
      repoNone: '未指派',
      codeRepos: '代码仓库',
      pickTitle: '选择工作目录',
      pickDefault: '默认工作区',
      pickCustom: '自定义路径（绝对）',
      remove: '移除',
      confirm: '确认',
      unlink: '解除',
      unnamed: '未命名会话',
      create: '创建',
      saving: '创建中…',
      archiving: '归档中…',
      archiveTitle: '整理并归档',
      retroLabel: '终版复盘（留空则由 LLM 自动生成，追加到任务文件「复盘」区）',
      followLabel: '遗留事项 → 后续任务（可选，逐条添加）',
      followAdd: '添加',
      confirmArchive: '确认归档',
      previewRetro: '生成复盘预览',
      previewing: '生成中…',
      archiveHint: '归档 ≠ 删除：看板隐藏、归档区可恢复，任务文件与会话关联保留。',
      detailFile: '任务文件',
      detailSessions: '关联会话',
      detailHistory: '状态历史',
      open: '打开',
      sediment: '沉淀',
      autoZone: '自动',
      handZone: '手写',
      noTasks: '看板为空。点「＋ 新建任务」，或在对话里让助手 task_create 起草。',
      noArchived: '归档区为空。',
      noMatch: '无匹配任务',
      loading: '正在加载…',
      connectFailed: '无法连接 Host 插件，请确认插件已启用。',
      retry: '重试',
      fileFailed: '任务文件读取失败（可能被移动或删除）。',
      retryFile: '重试读取',
      draftTitle: '任务草稿：{t}',
      draftHint: '来自本会话讨论 · 确认后进入看板「计划中」',
      draftConfirm: '确认创建',
      draftLink: '创建并关联本会话',
      draftDiscard: '取消',
      edit: '编辑',
      saveCreate: '保存并创建',
      saveLink: '保存并关联本会话',
      cancelEdit: '取消编辑',
      suggestTitle: '本会话话题与任务「{t}」匹配',
      suggestHint: '关联后进展可沉淀进任务文件；不关联也完全不影响本会话。',
      suggestLink: '关联',
      suggestSkip: '不用，简单会话',
      idleTitle: '会话已空闲超过 {m} 分钟，把进展沉淀到任务？',
      idleHint: '仅更新自动区，手写区不动；写入后用 git diff 审查。',
      idleDo: '沉淀 /handoff',
      idleLater: '稍后',
      markTitle: '已关联任务',
      dragHint: '拖拽卡片切换状态；拖入「已完结」会先弹整理确认',
      repoAll: '全部仓库',
      statusLabel: '状态',
      kindDesign: '设计',
      kindDev: '开发',
      kindInvestigate: '排查',
      kindFix: '修复',
      actionFailed: '操作失败：{e}',
    };
    const en = {
      panel: 'Task board',
      title: 'Task board',
      subtitle: 'Tasks as first-class work items · optional session links · organize and archive when done',
      search: 'Search tasks / descriptions…',
      newTask: '+ New task',
      archiveEntry: 'Archive',
      backBoard: 'Back to board',
      colPlanned: 'Planned',
      colActive: 'Active',
      colDone: 'Done',
      archivedView: 'Archive',
      sessions: '{n} sessions',
      noSessions: '0 sessions',
      updated: 'digest updated {t}',
      created: 'created {t}',
      archivedAt: 'archived {t}',
      newSession: '+ New session from task',
      detail: 'Detail',
      restore: 'Restore',
      organize: 'Organize & archive',
      finishOnly: 'Mark done only',
      finish: '✓ Mark done',
      cancel: 'Cancel',
      createTitle: 'New task',
      fieldTitle: 'Title',
      fieldDesc: 'Description (pre-fills the task file goal zone)',
      fieldRepo: 'Code repository (optional, absolute path)',
      repoHint: 'Leave empty to bind no code repo; new sessions from the task use the default workspace; last choice remembered',
      noRepo: 'No code repo',
      repoNone: 'Unassigned',
      codeRepos: 'Code repositories',
      pickTitle: 'Choose working directory',
      pickDefault: 'Default workspace',
      pickCustom: 'Custom path (absolute)',
      remove: 'Remove',
      confirm: 'Confirm',
      unlink: 'Unlink',
      unnamed: 'Untitled session',
      create: 'Create',
      saving: 'Creating…',
      archiving: 'Archiving…',
      archiveTitle: 'Organize & archive',
      retroLabel: 'Final retrospective (leave empty to let the LLM draft it; appended to the task file)',
      followLabel: 'Leftovers → follow-up tasks (optional)',
      followAdd: 'Add',
      confirmArchive: 'Confirm archive',
      previewRetro: 'Draft retrospective',
      previewing: 'Drafting…',
      archiveHint: 'Archive is not delete: hidden from the board, restorable, file and links kept.',
      detailFile: 'Task file',
      detailSessions: 'Linked sessions',
      detailHistory: 'Status history',
      open: 'Open',
      sediment: 'Sediment',
      autoZone: 'auto',
      handZone: 'hand',
      noTasks: 'The board is empty. Use "+ New task", or ask the assistant to draft one with task_create.',
      noArchived: 'The archive is empty.',
      noMatch: 'No matching tasks',
      loading: 'Loading…',
      connectFailed: 'Cannot reach the Host plugin. Make sure it is enabled.',
      retry: 'Retry',
      fileFailed: 'Could not read the task file (moved or deleted?).',
      retryFile: 'Retry read',
      draftTitle: 'Task draft: {t}',
      draftHint: 'From this session · confirming puts it in Planned',
      draftConfirm: 'Confirm',
      draftLink: 'Confirm & link this session',
      draftDiscard: 'Cancel',
      edit: 'Edit',
      saveCreate: 'Save & create',
      saveLink: 'Save & link this session',
      cancelEdit: 'Cancel edit',
      suggestTitle: 'This session matches task "{t}"',
      suggestHint: 'Linking lets progress sediment into the task file; skipping changes nothing.',
      suggestLink: 'Link',
      suggestSkip: 'No, simple session',
      idleTitle: 'Idle over {m} minutes — sediment progress into the task?',
      idleHint: 'Auto zones only; hand zones untouched; review the write with git diff.',
      idleDo: 'Sediment /handoff',
      idleLater: 'Later',
      markTitle: 'Linked to a task',
      dragHint: 'Drag cards to change status; dropping into Done asks to organize first',
      repoAll: 'All repositories',
      statusLabel: 'Status',
      kindDesign: 'Design',
      kindDev: 'Dev',
      kindInvestigate: 'Investigate',
      kindFix: 'Fix',
      actionFailed: 'Action failed: {e}',
    };

    /** Fetch a Host route through the page carrier when present, else browser fetch. */
    function apiFetch(route, init, query) {
      const url = new URL(`api/task-board/${route}`, document.baseURI);
      if (query) for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
      const carrier = globalThis.__DSH_TRANSPORT__ && globalThis.__DSH_TRANSPORT__.fetch;
      const doFetch = carrier || globalThis.fetch.bind(globalThis);
      return doFetch(url.href, init);
    }
    async function apiJson(route, init, query) {
      const res = await apiFetch(route, init, query);
      const data = await res.json();
      if (!data || data.ok !== true) throw new Error((data && data.error) || `HTTP ${res.status}`);
      return data.value;
    }
    const post = (route, body) => apiJson(route, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) });

    // Shared snapshot store: one fetch loop for pages, cards, and row marks.
    let snapshot = null;
    let snapshotError = null;
    const listeners = new Set();
    let loop = null;
    async function refresh() {
      try { snapshot = await apiJson('state', { method: 'GET' }); snapshotError = null; }
      catch (error) { snapshotError = error instanceof Error ? error.message : String(error); }
      for (const fn of listeners) fn();
    }
    function subscribe(fn) {
      listeners.add(fn);
      if (snapshot === null && snapshotError === null) void refresh();
      if (loop === null) loop = setInterval(() => { void refresh(); }, 8000);
      return () => {
        listeners.delete(fn);
        if (listeners.size === 0 && loop !== null) { clearInterval(loop); loop = null; }
      };
    }
    function useSnapshot() {
      const [, setTick] = useState(0);
      useEffect(() => subscribe(() => setTick(x => x + 1)), []);
      return { state: snapshot, error: snapshotError };
    }
    const linkOf = (state, sessionId) => (state?.links ?? []).find(l => l.sessionId === sessionId);
    const taskOf = (state, id) => (state?.tasks ?? []).find(t => t.id === id);
    const tagOf = (state, sessionId) => (state?.tags ?? []).find(x => x.sessionId === sessionId);
    const sessionCount = (state, id) => (state?.links ?? []).filter(l => l.taskId === id).length;
    const shortTime = iso => (iso ?? '').replace('T', ' ').slice(5, 16);
    const KIND_KEY = { design: 'kindDesign', dev: 'kindDev', investigate: 'kindInvestigate', fix: 'kindFix' };
    const STATUS_KEY = { planned: 'colPlanned', active: 'colActive', done: 'colDone' };

    function KanbanIcon({ size }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true, style: { display: 'block' } },
        h('rect', { x: 3, y: 4, width: 5, height: 16, rx: 1.5, stroke: 'currentColor', strokeWidth: 1.5 }),
        h('rect', { x: 9.5, y: 4, width: 5, height: 11, rx: 1.5, stroke: 'currentColor', strokeWidth: 1.5 }),
        h('rect', { x: 16, y: 4, width: 5, height: 7, rx: 1.5, stroke: 'currentColor', strokeWidth: 1.5 }));
    }
    function MarkIcon() {
      return h('svg', { width: 12, height: 12, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true, style: { display: 'block' } },
        h('rect', { x: 3, y: 4, width: 5, height: 16, rx: 1.5, stroke: 'currentColor', strokeWidth: 2 }),
        h('rect', { x: 9.5, y: 4, width: 5, height: 11, rx: 1.5, stroke: 'currentColor', strokeWidth: 2 }),
        h('rect', { x: 16, y: 4, width: 5, height: 7, rx: 1.5, stroke: 'currentColor', strokeWidth: 2 }));
    }

    const CSS = `
.tb-root{position:relative;height:100%;overflow:auto;padding:24px;box-sizing:border-box;color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5;}
.tb-wrap{max-width:1180px;margin:0 auto;display:flex;flex-direction:column;gap:14px;}
.tb-head{display:flex;align-items:flex-start;gap:12px;flex-wrap:wrap;}
.tb-title{font-size:20px;font-weight:650;margin:0;}
.tb-sub{margin:2px 0 0;color:var(--dsw-alias-label-secondary);font-size:12.5px;}
.tb-spacer{flex:1;}
.tb-search{background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);border-radius:8px;padding:7px 10px;font-size:12.5px;width:220px;}
.tb-search:focus{outline:none;border-color:var(--dsw-alias-link);}
.tb-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-radius:8px;padding:6px 12px;font-size:12.5px;cursor:pointer;}
.tb-btn:hover{background:var(--dsw-alias-bg-overlay);}
.tb-btn:disabled{opacity:.5;cursor:not-allowed;}
.tb-btn.tb-primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-inverted);}
.tb-btn.tb-primary:hover{background:var(--dsw-alias-button-primary-hover);}
.tb-btn.tb-small{padding:3px 9px;font-size:11.5px;border-radius:6px;}
.tb-meta{color:var(--dsw-alias-label-secondary);font-size:11.5px;}
.tb-hint{color:var(--dsw-alias-label-secondary);font-size:11.5px;}
.tb-board{display:flex;gap:14px;align-items:flex-start;}
.tb-col{flex:1;min-width:0;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px;min-height:220px;}
.tb-col.tb-over{border-color:var(--dsw-alias-link);}
.tb-colhead{display:flex;align-items:center;gap:7px;font-weight:650;font-size:12.5px;padding:2px 4px;}
.tb-dot{width:8px;height:8px;border-radius:50%;}
.tb-count{background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:9px;font-size:10.5px;color:var(--dsw-alias-label-secondary);padding:0 7px;}
.tb-card{background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;cursor:grab;}
.tb-card:hover{border-color:color-mix(in srgb, var(--dsw-alias-link) 35%, var(--dsw-alias-border-l2));}
.tb-cardtitle{font-weight:600;font-size:13px;}
.tb-repo{align-self:flex-start;font-size:10.5px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:1px 7px;white-space:nowrap;}
.tb-cardrow{display:flex;gap:6px;align-items:center;flex-wrap:wrap;}
.tb-empty{color:var(--dsw-alias-label-secondary);font-size:12.5px;padding:24px;text-align:center;}
.tb-warn{color:var(--dsw-alias-state-warn-primary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:10px;font-size:12.5px;}
.tb-overlay{position:absolute;inset:0;background:color-mix(in srgb, var(--dsw-alias-bg-base) 72%, transparent);display:flex;align-items:center;justify-content:center;z-index:30;}
.tb-modal{width:560px;max-width:calc(100% - 48px);max-height:calc(100% - 48px);overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:14px;padding:18px;display:flex;flex-direction:column;gap:12px;box-shadow:0 16px 48px color-mix(in srgb, var(--dsw-alias-label-primary) 25%, transparent);}
.tb-modal h2{margin:0;font-size:15px;font-weight:650;}
.tb-field{display:flex;flex-direction:column;gap:4px;}
.tb-label{font-size:11.5px;font-weight:600;color:var(--dsw-alias-label-secondary);}
.tb-input,.tb-area{background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:8px 10px;color:var(--dsw-alias-label-primary);font-size:12.5px;font-family:inherit;width:100%;box-sizing:border-box;}
.tb-input:focus,.tb-area:focus{outline:none;border-color:var(--dsw-alias-link);}
.tb-area{min-height:88px;resize:vertical;line-height:1.6;}
.tb-detail{display:flex;gap:14px;align-items:flex-start;}
.tb-doc{flex:1.5;min-width:0;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;overflow:hidden;}
.tb-dochead{padding:8px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);font-family:ui-monospace,Menlo,monospace;font-size:11px;color:var(--dsw-alias-label-secondary);}
.tb-docbody{padding:14px 16px;white-space:pre-wrap;font-size:12.5px;line-height:1.75;color:var(--dsw-alias-label-secondary);}
.tb-docbody h3{margin:10px 0 2px;font-size:12.5px;color:var(--dsw-alias-label-primary);display:flex;gap:6px;align-items:center;}
.tb-zone{font-size:9.5px;border-radius:4px;padding:0 5px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);}
.tb-side{flex:1;min-width:0;display:flex;flex-direction:column;gap:12px;}
.tb-panel{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;overflow:hidden;}
.tb-panelhead{padding:8px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);font-weight:650;font-size:12px;}
.tb-row{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:12px;color:var(--dsw-alias-label-secondary);}
.tb-row:last-child{border-bottom:none;}
.tb-clickable{cursor:pointer;}
.tb-clickable:hover{background:var(--dsw-alias-bg-overlay);}
.tb-link{color:var(--dsw-alias-link);cursor:pointer;font-size:11.5px;background:none;border:none;padding:0;}
.tb-kind{font-size:10px;border-radius:4px;padding:0 6px;background:color-mix(in srgb, var(--dsw-alias-link) 10%, var(--dsw-alias-bg-layer-2));border:1px solid color-mix(in srgb, var(--dsw-alias-link) 25%, var(--dsw-alias-border-l1));color:var(--dsw-alias-link);}
.tb-cards{display:flex;flex-direction:column;gap:8px;padding:8px 0;max-width:var(--dsh-composer-card-max-width, 960px);margin:0 auto;width:100%;}
.tb-card-note{display:flex;gap:10px;align-items:flex-start;border:1px solid color-mix(in srgb, var(--dsw-alias-link) 30%, var(--dsw-alias-border-l1));background:color-mix(in srgb, var(--dsw-alias-link) 5%, var(--dsw-alias-bg-layer-1));border-radius:12px;padding:12px 14px;}
.tb-card-note.tb-accent{border-color:color-mix(in srgb, var(--dsw-alias-link) 45%, var(--dsw-alias-border-l1));}
.tb-card-note.tb-idle{border-color:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, var(--dsw-alias-border-l1));background:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 6%, var(--dsw-alias-bg-layer-1));}
.tb-card-icon{width:28px;height:28px;flex:none;border-radius:8px;background:color-mix(in srgb, var(--dsw-alias-link) 14%, transparent);color:var(--dsw-alias-link);display:flex;align-items:center;justify-content:center;}
.tb-card-icon.tb-warn-icon{background:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 14%, transparent);color:var(--dsw-alias-state-warn-primary);}
.tb-card-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px;}
.tb-titlerow{display:flex;align-items:center;gap:8px;min-width:0;}
.tb-card-note .tb-t{font-weight:600;font-size:13px;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.tb-card-note .tb-repo{margin-left:auto;align-self:center;}
.tb-desc{font-size:11.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.tb-card-note .tb-btn{height:26px;padding:0 11px;font-size:11.5px;border-radius:7px;}
.tb-card-note .tb-cardrow{margin-top:3px;}
.tb-chip{display:inline-flex;align-items:center;gap:6px;font-size:11px;color:var(--dsw-alias-link);}
.tb-zone-block{border-top:1px solid var(--dsw-alias-border-l1);margin-top:8px;padding-top:6px;}
.tb-zone-head{display:flex;align-items:center;gap:7px;width:100%;background:none;border:none;padding:4px 0;cursor:pointer;color:var(--dsw-alias-label-primary);font-size:12.5px;font-weight:600;text-align:left;font-family:inherit;}
.tb-caret{color:var(--dsw-alias-link);width:10px;flex:none;}
.tb-zone-rows{padding:2px 0 6px 17px;display:flex;flex-direction:column;gap:4px;}
.tb-zone-row{font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.6;}
`;

    function Zone({ zone, t }) {
      const [open, setOpen] = useState(false);
      return h('div', { className: 'tb-zone-block' },
        h('button', { className: 'tb-zone-head', onClick: () => setOpen(!open), 'aria-expanded': open },
          h('span', { className: 'tb-caret' }, open ? '▾' : '▸'),
          h('span', null, zone.name),
          zone.marked ? h('span', { className: 'tb-zone' }, zone.auto ? t('autoZone') : t('handZone')) : null,
          h('span', { className: 'tb-count' }, zone.rows.length)),
        open ? h('div', { className: 'tb-zone-rows' },
          zone.rows.length === 0 ? h('div', { className: 'tb-zone-row' }, '—')
            : zone.rows.map((r, i) => h('div', { key: i, className: 'tb-zone-row' }, r))) : null);
    }

    function ZoneDoc({ content, t }) {
      const lines = (content ?? '').split('\n');
      const zones = [];
      const head = [];
      let cur = null;
      let inFront = false;
      lines.forEach((line, i) => {
        if (i === 0 && line === '---') { inFront = true; return; }
        if (inFront) { if (line === '---') inFront = false; return; }
        const m = /^## (.+?)\s*(<!--\s*(自动区|手写区)\s*-->)?\s*$/.exec(line);
        if (m) { cur = { name: m[1], auto: m[3] === '自动区', marked: Boolean(m[3]), rows: [] }; zones.push(cur); return; }
        if (line.trim() === '') return;
        if (cur === null) { head.push(line); return; }
        let text = line;
        if (/^- \[ \]/.test(text)) text = '☐' + text.slice(5);
        else if (/^- \[x\]/i.test(text)) text = '☑' + text.slice(5);
        else if (/^- /.test(text)) text = '•' + text.slice(1);
        cur.rows.push(text);
      });
      return h('div', { className: 'tb-docbody' },
        head.map((l, i) => h('div', { key: `h${i}` }, l)),
        zones.map(z => h(Zone, { key: z.name, zone: z, t })));
    }

    function CreateDialog({ t, repos, onClose, onDone }) {
      const remembered = (() => { try { return globalThis.localStorage.getItem('tb-last-repo') ?? ''; } catch (_e) { return ''; } })();
      const [title, setTitle] = useState('');
      const [desc, setDesc] = useState('');
      const [repo, setRepo] = useState(remembered || repos[0] || '');
      const [busy, setBusy] = useState(false);
      const [err, setErr] = useState('');
      const submit = async () => {
        setBusy(true); setErr('');
        try {
          await post('task/create', { title, description: desc, repos: repo.trim() !== '' ? [repo.trim()] : [], draft: false, origin: 'board' });
          try { globalThis.localStorage.setItem('tb-last-repo', repo); } catch (_e) { /* private mode */ }
          await refresh(); onDone();
        } catch (error) { setErr(error.message); setBusy(false); }
      };
      return h('div', { className: 'tb-overlay', onClick: () => { if (!busy) onClose(); } },
        h('div', { className: 'tb-modal', onClick: e => e.stopPropagation() },
          h('h2', null, t('createTitle')),
          h('div', { className: 'tb-field' }, h('span', { className: 'tb-label' }, t('fieldTitle')),
            h('input', { className: 'tb-input', value: title, onChange: e => setTitle(e.target.value), autoFocus: true })),
          h('div', { className: 'tb-field' }, h('span', { className: 'tb-label' }, t('fieldDesc')),
            h('textarea', { className: 'tb-area', value: desc, onChange: e => setDesc(e.target.value) })),
          h('div', { className: 'tb-field' }, h('span', { className: 'tb-label' }, t('fieldRepo')),
            h('input', { className: 'tb-input', value: repo, list: 'tb-repos', onChange: e => setRepo(e.target.value) }),
            h('datalist', { id: 'tb-repos' }, repos.map(r => h('option', { key: r, value: r }))),
            h('span', { className: 'tb-hint' }, t('repoHint'))),
          err ? h('div', { className: 'tb-warn', role: 'alert' }, err) : null,
          h('div', { className: 'tb-cardrow' },
            h('button', { className: 'tb-btn tb-primary', disabled: busy || title.trim() === '', onClick: submit }, busy ? t('saving') : t('create')),
            h('button', { className: 'tb-btn', disabled: busy, onClick: onClose }, t('cancel')))));
    }

    function ArchiveDialog({ t, task, onClose, onDone }) {
      const [retro, setRetro] = useState('');
      const [follows, setFollows] = useState([]);
      const [fuTitle, setFuTitle] = useState('');
      const [busy, setBusy] = useState(false);
      const [previewing, setPreviewing] = useState(false);
      const [err, setErr] = useState('');
      const preview = async () => {
        setPreviewing(true); setErr('');
        try { const v = await post('task/retro-preview', { id: task.id }); setRetro(v.retrospective); }
        catch (e) { setErr(e.message); }
        setPreviewing(false);
      };
      const run = async archive => {
        setBusy(true); setErr('');
        try {
          if (archive) await post('task/archive', { id: task.id, retrospective: retro, followUps: follows.map(x => ({ title: x })) });
          else await post('task/patch', { id: task.id, status: 'done' });
          await refresh(); onDone();
        } catch (error) { setErr(error.message); setBusy(false); }
      };
      return h('div', { className: 'tb-overlay', onClick: () => { if (!busy) onClose(); } },
        h('div', { className: 'tb-modal', onClick: e => e.stopPropagation() },
          h('h2', null, `${t('archiveTitle')} · ${task.title}`),
          h('div', { className: 'tb-field' }, h('span', { className: 'tb-label' }, t('retroLabel')),
            h('textarea', { className: 'tb-area', value: retro, onChange: e => setRetro(e.target.value) })),
          h('div', { className: 'tb-field' }, h('span', { className: 'tb-label' }, t('followLabel')),
            follows.map((f, i) => h('div', { key: i, className: 'tb-row' }, f,
              h('button', { className: 'tb-link', onClick: () => setFollows(follows.filter((_x, j) => j !== i)) }, '×'))),
            h('div', { className: 'tb-cardrow' },
              h('input', { className: 'tb-input', value: fuTitle, onChange: e => setFuTitle(e.target.value) }),
              h('button', {
                className: 'tb-btn tb-small', disabled: fuTitle.trim() === '',
                onClick: () => { setFollows([...follows, fuTitle.trim()]); setFuTitle(''); },
              }, t('followAdd')))),
          h('div', { className: 'tb-hint' }, t('archiveHint')),
          err ? h('div', { className: 'tb-warn', role: 'alert' }, err) : null,
          h('div', { className: 'tb-cardrow' },
            h('button', { className: 'tb-btn tb-primary', disabled: busy || previewing, onClick: () => run(true) }, busy ? t('archiving') : t('confirmArchive')),
            h('button', { className: 'tb-btn', disabled: busy || previewing, onClick: preview }, previewing ? t('previewing') : t('previewRetro')),
            h('button', { className: 'tb-btn', disabled: busy || previewing, onClick: () => run(false) }, t('finishOnly')),
            h('button', { className: 'tb-btn', disabled: busy || previewing, onClick: onClose }, t('cancel')))));
    }

    function TaskCard({ t, state, task, busy, onOpen, onNewSession, onOrganize, onStatus }) {
      const n = sessionCount(state, task.id);
      const stamp = task.lastHandoffAt
        ? t('updated', { t: shortTime(task.lastHandoffAt) })
        : t('created', { t: shortTime(task.createdAt) });
      return h('div', {
        className: 'tb-card', draggable: true, role: 'button', tabIndex: 0,
        onClick: () => onOpen(task),
        onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(task); } },
        onDragStart: e => { e.dataTransfer.setData('text/plain', task.id); e.dataTransfer.effectAllowed = 'move'; },
      },
        h('div', { className: 'tb-cardtitle' }, task.title),
        h('span', { className: 'tb-repo', title: (task.repos ?? []).join('\n') || t('noRepo') },
          (task.repos ?? []).length === 0 ? t('noRepo')
            : `${task.repos[0].split('/').pop()}${task.repos.length > 1 ? ` +${task.repos.length - 1}` : ''}`),
        h('div', { className: 'tb-meta' }, `${n === 0 ? t('noSessions') : t('sessions', { n })} · ${task.archivedAt ? t('archivedAt', { t: shortTime(task.archivedAt) }) : stamp}`),
        h('div', { className: 'tb-cardrow' },
          !task.archivedAt ? h('button', { className: 'tb-btn tb-primary tb-small', disabled: busy, onClick: e => { e.stopPropagation(); onNewSession(task); } }, t('newSession')) : null,
          h('span', { className: 'tb-spacer' }),
          task.archivedAt
            ? h('button', { className: 'tb-btn tb-small', onClick: e => { e.stopPropagation(); onStatus(task, null); } }, t('restore'))
            : task.status === 'done'
              ? h('button', { className: 'tb-btn tb-small', onClick: e => { e.stopPropagation(); onOrganize(task); } }, t('organize'))
              : h('select', {
                  className: 'tb-input', style: { width: 'auto', padding: '2px 6px', fontSize: 11 },
                  value: task.status, 'aria-label': t('statusLabel'),
                  onClick: e => e.stopPropagation(),
                  onChange: e => { e.stopPropagation(); onStatus(task, e.target.value); },
                },
                  h('option', { value: 'planned' }, t('colPlanned')),
                  h('option', { value: 'active' }, t('colActive')),
                  h('option', { value: 'done' }, t('colDone')))));
    }

    function RepoPicker({ t, task, busy, onClose, onPick }) {
      const [custom, setCustom] = useState('');
      return h('div', { className: 'tb-overlay', onClick: () => { if (!busy) onClose(); } },
        h('div', { className: 'tb-modal', onClick: e => e.stopPropagation() },
          h('h2', null, `${t('pickTitle')} · ${task.title}`),
          h('div', { className: 'tb-cardrow' },
            (task.repos ?? []).map(r => h('button', { key: r, className: 'tb-btn', disabled: busy, onClick: () => onPick(r), title: r }, r.split('/').pop())),
            h('button', { className: 'tb-btn', disabled: busy, onClick: () => onPick(null) }, t('pickDefault'))),
          h('div', { className: 'tb-field' }, h('span', { className: 'tb-label' }, t('pickCustom')),
            h('div', { className: 'tb-cardrow' },
              h('input', { className: 'tb-input', value: custom, onChange: e => setCustom(e.target.value) }),
              h('button', { className: 'tb-btn tb-primary', disabled: busy || custom.trim() === '', onClick: () => onPick(custom.trim()) }, t('confirm')))),
          h('div', { className: 'tb-cardrow' }, h('button', { className: 'tb-btn', disabled: busy, onClick: onClose }, t('cancel')))));
    }

    function ReposPanel({ t, task, busy, onError }) {
      const [val, setVal] = useState('');
      const setRepos = async list => {
        try { await post('task/patch', { id: task.id, repos: list }); await refresh(); }
        catch (e) { onError(e.message); }
      };
      return h('div', { className: 'tb-panel' },
        h('div', { className: 'tb-panelhead' }, t('codeRepos')),
        (task.repos ?? []).map(r => h('div', { className: 'tb-row', key: r },
          h('span', { title: r, style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, r),
          h('span', { className: 'tb-spacer' }),
          h('button', { className: 'tb-link', disabled: busy, onClick: () => void setRepos((task.repos ?? []).filter(x => x !== r)) }, t('remove')))),
        (task.repos ?? []).length === 0 ? h('div', { className: 'tb-row' }, t('noRepo')) : null,
        h('div', { className: 'tb-row' },
          h('input', { className: 'tb-input', value: val, onChange: e => setVal(e.target.value), placeholder: t('pickCustom') }),
          h('button', {
            className: 'tb-btn tb-small', disabled: busy || val.trim() === '',
            onClick: () => { const v = val.trim(); setVal(''); void setRepos([...(task.repos ?? []), v]); },
          }, t('followAdd'))));
    }

    function BoardPage({ t, ctx }) {
      const { state, error } = useSnapshot();
      const [view, setView] = useState({ kind: 'board' });
      const [query, setQuery] = useState('');
      const [repo, setRepo] = useState('');
      const [dialog, setDialog] = useState(null);
      const [over, setOver] = useState(null);
      const [file, setFile] = useState(null);
      const [fileErr, setFileErr] = useState('');
      const [busy, setBusy] = useState(false);
      const [err, setErr] = useState('');

      const loadFile = useCallback(async taskId => {
        setFile(null); setFileErr('');
        try { setFile(await apiJson('file', { method: 'GET' }, { taskId })); }
        catch (e) { setFileErr(e.message); }
      }, []);
      const openDetail = useCallback(task => {
        setView({ kind: 'detail', taskId: task.id });
        void loadFile(task.id);
      }, [loadFile]);

      const newSession = useCallback(task => setDialog({ kind: 'pick', task }), []);
      const currentSessionId = () => {
        const rows = Object.values(ctx.sessions.list.getSnapshot().byId ?? {});
        const row = rows.find(r => (r.retainedBy?.mainView ?? 0) > 0);
        return row?.sessionId ?? row?.id;
      };
      const waitFor = async (fn, ms) => {
        const t0 = Date.now();
        for (;;) {
          const v = fn();
          if (v !== undefined && v !== false) return v;
          if (Date.now() - t0 > ms) return undefined;
          await new Promise(r => setTimeout(r, 120));
        }
      };
      const createSession = useCallback(async (task, repo) => {
        setBusy(true); setErr('');
        try {
          const before = currentSessionId();
          let workspaceId;
          if (repo) {
            const hit = (ctx.workspaces.list.getSnapshot().items ?? []).find(w => w.path === repo);
            workspaceId = hit?.workspaceId;
            if (workspaceId === undefined) {
              const created = await post('workspace-create', { repo });
              workspaceId = created.workspaceId;
              await waitFor(() => (ctx.workspaces.list.getSnapshot().items ?? []).some(w => w.workspaceId === workspaceId), 3000);
            }
          }
          // GUI-path creation: session belongs to a workspace, opens normally.
          ctx.uiWorkspace.startSession(workspaceId);
          const sid = await waitFor(() => {
            const id = currentSessionId();
            return id !== undefined && id !== before ? id : undefined;
          }, 5000);
          if (sid === undefined) throw new Error('新会话未出现；请手动打开后用 /task link 关联');
          await post('link', { sessionId: sid, taskId: task.id, origin: 'from-task' });
          await refresh();
          setDialog(null);
        } catch (e) { setErr(e.message); }
        setBusy(false);
      }, [ctx]);

      const sediment = useCallback(async sessionId => {
        setBusy(true); setErr('');
        try { await post('handoff', { sessionId }); await refresh(); }
        catch (e) { setErr(e.message); }
        setBusy(false);
      }, []);
      const unlinkSession = useCallback(async sessionId => {
        setBusy(true); setErr('');
        try { await post('unlink', { sessionId }); await refresh(); }
        catch (e) { setErr(e.message); }
        setBusy(false);
      }, []);

      const changeStatus = useCallback(async (task, status) => {
        setErr('');
        try {
          if (status === null) await post('task/restore', { id: task.id });
          else if (status === 'done' && task.status !== 'done') { setDialog({ kind: 'archive', task }); return; }
          else await post('task/patch', { id: task.id, status });
          await refresh();
        } catch (e) { setErr(e.message); }
      }, []);

      const drop = useCallback(async (status, e) => {
        e.preventDefault(); setOver(null);
        const id = e.dataTransfer.getData('text/plain');
        const task = taskOf(state, id);
        if (task !== undefined) await changeStatus(task, status);
      }, [state, changeStatus]);

      if (error !== null && state === null) {
        return h('div', { className: 'tb-root' }, h('style', null, CSS),
          h('div', { className: 'tb-warn', role: 'alert' }, t('connectFailed'), ' ',
            h('button', { className: 'tb-btn', onClick: () => void refresh() }, t('retry'))));
      }
      if (state === null) return h('div', { className: 'tb-root' }, h('style', null, CSS), h('div', { className: 'tb-meta' }, t('loading')));

      const repos = [...new Set(state.tasks.flatMap(x => x.repos ?? []))];
      const q = query.trim().toLowerCase();
      const matchActive = q !== '' || repo !== '';
      const match = x => (repo === '' || (repo === '__none__' ? (x.repos ?? []).length === 0 : (x.repos ?? []).includes(repo))) && (q === '' || x.title.toLowerCase().includes(q) || x.description.toLowerCase().includes(q));
      const columns = [
        ['planned', t('colPlanned'), 'var(--dsw-alias-label-secondary)'],
        ['active', t('colActive'), 'var(--dsw-alias-link)'],
        ['done', t('colDone'), 'var(--dsw-alias-label-primary)'],
      ];
      const detailTask = view.kind === 'detail' ? taskOf(state, view.taskId) : undefined;
      const archivedList = state.tasks.filter(x => x.archivedAt && match(x));
      const controls = h(React.Fragment, null,
        h('input', { className: 'tb-search', placeholder: t('search'), value: query, onChange: e => setQuery(e.target.value) }),
        h('select', { className: 'tb-input', style: { width: 'auto' }, value: repo, onChange: e => setRepo(e.target.value) },
          h('option', { value: '' }, t('repoAll')), h('option', { value: '__none__' }, t('repoNone')), repos.map(r => h('option', { key: r, value: r }, r))));

      return h('div', { className: 'tb-root' },
        h('style', null, CSS),
        h('div', { className: 'tb-wrap' },
          h('div', { className: 'tb-head' },
            view.kind === 'board' ? null : h('button', { className: 'tb-btn tb-small', onClick: () => setView({ kind: 'board' }) }, '← ' + t('backBoard')),
            h('div', null,
              h('h1', { className: 'tb-title' }, view.kind === 'detail' && detailTask ? detailTask.title : view.kind === 'archive' ? t('archivedView') : t('title')),
              h('p', { className: 'tb-sub', title: detailTask ? (detailTask.repos ?? []).join('\n') : '' }, view.kind === 'detail' && detailTask ? `${(detailTask.repos ?? []).length === 0 ? t('noRepo') : detailTask.repos.map(r => r.split('/').pop()).join(', ')} · ${t(STATUS_KEY[detailTask.status])}` : t('subtitle'))),
            h('span', { className: 'tb-spacer' }),
            view.kind !== 'detail' ? controls : null,
            view.kind === 'board' ? h('button', { className: 'tb-btn', onClick: () => setView({ kind: 'archive' }) }, `${t('archiveEntry')} · ${state.tasks.filter(x => x.archivedAt).length}`) : null,
            view.kind === 'board' ? h('button', { className: 'tb-btn tb-primary', onClick: () => setDialog({ kind: 'create' }) }, t('newTask')) : null,
            view.kind === 'detail' && detailTask && !detailTask.archivedAt ? h('button', { className: 'tb-btn tb-primary', disabled: busy, onClick: () => newSession(detailTask) }, t('newSession')) : null,
            view.kind === 'detail' && detailTask && !detailTask.archivedAt && detailTask.status !== 'done' ? h('button', { className: 'tb-btn', disabled: busy, onClick: () => changeStatus(detailTask, 'done') }, t('finish')) : null,
            view.kind === 'detail' && detailTask && !detailTask.archivedAt && detailTask.status === 'done' ? h('button', { className: 'tb-btn', onClick: () => setDialog({ kind: 'archive', task: detailTask }) }, t('organize')) : null),
          err ? h('div', { className: 'tb-warn', role: 'alert' }, err) : null,
          view.kind === 'board' ? h('div', { className: 'tb-hint' }, t('dragHint')) : null,
          view.kind === 'board' ? h('div', { className: 'tb-board' },
            columns.map(([status, label, color]) => {
              const list = state.tasks.filter(x => !x.archivedAt && x.status === status && match(x));
              return h('div', {
                key: status, className: 'tb-col' + (over === status ? ' tb-over' : ''),
                onDragOver: e => { e.preventDefault(); setOver(status); },
                onDragLeave: () => setOver(null),
                onDrop: e => void drop(status, e),
              },
                h('div', { className: 'tb-colhead' }, h('span', { className: 'tb-dot', style: { background: color } }), label,
                  h('span', { className: 'tb-count' }, list.length)),
                list.map(task => h(TaskCard, {
                  key: task.id, t, state, task, busy,
                  onOpen: openDetail, onNewSession: newSession,
                  onOrganize: x => setDialog({ kind: 'archive', task: x }), onStatus: changeStatus,
                })),
                list.length === 0 ? h('div', { className: 'tb-meta', style: { padding: 8 } }, matchActive ? t('noMatch') : '—') : null);
            })) : null,
          view.kind === 'board' && state.tasks.filter(x => !x.archivedAt).length === 0 ? h('div', { className: 'tb-empty' }, t('noTasks')) : null,
          view.kind === 'archive' ? h('div', { className: 'tb-board' },
            h('div', { className: 'tb-col' },
              h('div', { className: 'tb-colhead' }, t('archivedView'), h('span', { className: 'tb-count' }, archivedList.length)),
              archivedList.map(task => h(TaskCard, {
                key: task.id, t, state, task, busy, onOpen: openDetail, onNewSession: newSession,
                onOrganize: x => setDialog({ kind: 'archive', task: x }), onStatus: changeStatus,
              })),
              archivedList.length === 0 ? h('div', { className: 'tb-meta', style: { padding: 8 } }, matchActive ? t('noMatch') : t('noArchived')) : null)) : null,
          view.kind === 'detail' && detailTask ? h('div', { className: 'tb-detail' },
            h('div', { className: 'tb-doc' },
              h('div', { className: 'tb-dochead' }, file ? file.path : detailTask.digestPath),
              file ? h(ZoneDoc, { content: file.content, t })
                : fileErr !== '' ? h('div', { className: 'tb-docbody' },
                    h('div', { className: 'tb-warn', role: 'alert' }, t('fileFailed')),
                    h('button', { className: 'tb-btn tb-small', style: { marginTop: 8 }, onClick: () => void loadFile(detailTask.id) }, t('retryFile')))
                  : h('div', { className: 'tb-docbody' }, t('loading'))),
            h('div', { className: 'tb-side' },
              h(ReposPanel, { t, task: detailTask, busy, onError: setErr }),
              h('div', { className: 'tb-panel' },
                h('div', { className: 'tb-panelhead' }, `${t('detailSessions')} · ${sessionCount(state, detailTask.id)}`),
                state.links.filter(l => l.taskId === detailTask.id).map(l => {
                  const tag = tagOf(state, l.sessionId);
                  return h('div', {
                    className: 'tb-row tb-clickable', key: l.sessionId, role: 'button', tabIndex: 0, title: l.sessionId,
                    onClick: () => ctx.uiWorkspace.openSession(l.sessionId),
                    onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ctx.uiWorkspace.openSession(l.sessionId); } },
                  },
                    tag ? h('span', { className: 'tb-kind' }, t(KIND_KEY[tag.kind])) : null,
                    h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, l.title || t('unnamed')),
                    h('span', { className: 'tb-spacer' }),
                    h('button', { className: 'tb-link', disabled: busy, onClick: e => { e.stopPropagation(); void sediment(l.sessionId); } }, t('sediment')),
                    h('button', { className: 'tb-link', disabled: busy, onClick: e => { e.stopPropagation(); void unlinkSession(l.sessionId); } }, t('unlink')));
                }),
                sessionCount(state, detailTask.id) === 0 ? h('div', { className: 'tb-row' }, t('noSessions')) : null),
              h('div', { className: 'tb-panel' },
                h('div', { className: 'tb-panelhead' }, t('detailHistory')),
                state.changes.filter(c => c.taskId === detailTask.id).slice(-8).reverse().map(c => h('div', { className: 'tb-row', key: c.id },
                  `${c.from} → ${c.to}`, h('span', { className: 'tb-spacer' }), h('span', { className: 'tb-meta' }, `${c.by} · ${shortTime(c.at)}`))),
                state.changes.filter(c => c.taskId === detailTask.id).length === 0 ? h('div', { className: 'tb-row' }, t('created', { t: shortTime(detailTask.createdAt) })) : null))) : null),
        dialog && dialog.kind === 'create' ? h(CreateDialog, { t, repos, onClose: () => setDialog(null), onDone: () => setDialog(null) }) : null,
        dialog && dialog.kind === 'archive' ? h(ArchiveDialog, { t, task: dialog.task, onClose: () => setDialog(null), onDone: () => setDialog(null) }) : null,
        dialog && dialog.kind === 'pick' ? h(RepoPicker, { t, task: dialog.task, busy, onClose: () => setDialog(null), onPick: repo => void createSession(dialog.task, repo) }) : null);
    }

    /** Per-session cards above the composer: draft confirmation / link suggestion / idle sediment. */
    function Cards({ sessionId, t }) {
      const [cards, setCards] = useState(null);
      const [busy, setBusy] = useState(false);
      const [err, setErr] = useState('');
      const [editing, setEditing] = useState(null);
      const load = useCallback(async () => {
        try { setCards(await apiJson('cards', { method: 'GET' }, { sessionId })); } catch (_e) { setCards(null); }
      }, [sessionId]);
      useEffect(() => {
        void load();
        const timer = setInterval(() => { void load(); }, 8000);
        return () => clearInterval(timer);
      }, [load]);
      const act = useCallback(async fn => {
        setBusy(true); setErr('');
        try { await fn(); await load(); await refresh(); }
        catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
        setBusy(false);
      }, [load]);
      if (cards === null && err === '') return null;
      const notes = [];
      if (err !== '') notes.push(h('div', { className: 'tb-warn', role: 'alert', key: 'err' }, t('actionFailed', { e: err })));
      const icon = kind => h('div', { className: 'tb-card-icon' + (kind === 'idle' ? ' tb-warn-icon' : '') },
        kind === 'idle'
          ? h('svg', { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
              h('circle', { cx: 12, cy: 12, r: 8.5, stroke: 'currentColor', strokeWidth: 2 }),
              h('path', { d: 'M12 7.5V12l3 2', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }))
          : kind === 'link'
            ? h('svg', { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
                h('path', { d: 'M9 15l6-6M8.5 12.5l-2 2a3.5 3.5 0 105 5l2-2M15.5 11.5l2-2a3.5 3.5 0 10-5-5l-2 2', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }))
            : h(KanbanIcon, { size: 15 }));
      for (const draft of cards?.drafts ?? []) {
        if (editing && editing.id === draft.id) {
          notes.push(h('div', { className: 'tb-card-note tb-accent', key: `e-${draft.id}` },
            icon('draft'),
            h('div', { className: 'tb-card-body' },
              h('div', { className: 'tb-titlerow' },
                h('span', { className: 'tb-t' }, t('draftTitle', { t: draft.title })),
                h('span', { className: 'tb-repo', title: (draft.repos ?? []).join('\n') || t('noRepo') },
                  (draft.repos ?? []).length === 0 ? t('noRepo') : `${draft.repos[0].split('/').pop()}${draft.repos.length > 1 ? ` +${draft.repos.length - 1}` : ''}`)),
              h('div', { className: 'tb-field' }, h('span', { className: 'tb-label' }, t('fieldTitle')),
                h('input', { className: 'tb-input', value: editing.title, onChange: e => setEditing({ ...editing, title: e.target.value }) })),
              h('div', { className: 'tb-field' }, h('span', { className: 'tb-label' }, t('fieldDesc')),
                h('textarea', { className: 'tb-area', value: editing.description, onChange: e => setEditing({ ...editing, description: e.target.value }) })),
              h('div', { className: 'tb-cardrow' },
                h('button', {
                  className: 'tb-btn tb-primary tb-small', disabled: busy || editing.title.trim() === '',
                  onClick: () => act(async () => { await post('task/promote', { id: draft.id, title: editing.title, description: editing.description }); setEditing(null); }),
                }, t('saveCreate')),
                h('button', {
                  className: 'tb-btn tb-small', disabled: busy || editing.title.trim() === '',
                  onClick: () => act(async () => { await post('task/promote', { id: draft.id, title: editing.title, description: editing.description, linkSessionId: sessionId }); setEditing(null); }),
                }, t('saveLink')),
                h('button', { className: 'tb-btn tb-small', disabled: busy, onClick: () => setEditing(null) }, t('cancelEdit'))))));
          continue;
        }
        notes.push(h('div', { className: 'tb-card-note tb-accent', key: `d-${draft.id}` },
          icon('draft'),
          h('div', { className: 'tb-card-body' },
            h('div', { className: 'tb-titlerow' },
              h('span', { className: 'tb-t' }, t('draftTitle', { t: draft.title })),
              h('span', { className: 'tb-repo', title: (draft.repos ?? []).join('\n') || t('noRepo') },
                (draft.repos ?? []).length === 0 ? t('noRepo') : `${draft.repos[0].split('/').pop()}${draft.repos.length > 1 ? ` +${draft.repos.length - 1}` : ''}`)),
            h('div', { className: 'tb-desc' }, draft.description || t('draftHint')),
            h('div', { className: 'tb-cardrow' },
              h('button', { className: 'tb-btn tb-primary tb-small', disabled: busy, onClick: () => act(() => post('task/promote', { id: draft.id })) }, t('draftConfirm')),
              h('button', { className: 'tb-btn tb-small', disabled: busy, onClick: () => act(() => post('task/promote', { id: draft.id, linkSessionId: sessionId })) }, t('draftLink')),
              h('button', { className: 'tb-btn tb-small', disabled: busy, onClick: () => setEditing({ id: draft.id, title: draft.title, description: draft.description }) }, t('edit')),
              h('button', { className: 'tb-btn tb-small', disabled: busy, onClick: () => act(() => post('task/discard', { id: draft.id })) }, t('draftDiscard'))))));
      }
      if (cards?.suggestion) {
        notes.push(h('div', { className: 'tb-card-note', key: 'sug' },
          icon('link'),
          h('div', { className: 'tb-card-body' },
            h('div', { className: 'tb-titlerow' }, h('span', { className: 'tb-t' }, t('suggestTitle', { t: cards.suggestion.title }))),
            h('div', { className: 'tb-desc' }, t('suggestHint')),
            h('div', { className: 'tb-cardrow' },
              h('button', { className: 'tb-btn tb-primary tb-small', disabled: busy, onClick: () => act(() => post('link', { sessionId, taskId: cards.suggestion.taskId, origin: 'confirmed-suggestion' })) }, t('suggestLink')),
              h('button', { className: 'tb-btn tb-small', disabled: busy, onClick: () => act(() => post('suggest/dismiss', { sessionId, rejectTaskId: cards.suggestion.taskId })) }, t('suggestSkip'))))));
      }
      if (cards?.idleDue && cards.linkedTaskId) {
        notes.push(h('div', { className: 'tb-card-note tb-idle', key: 'idle' },
          icon('idle'),
          h('div', { className: 'tb-card-body' },
            h('div', { className: 'tb-titlerow' }, h('span', { className: 'tb-t' }, t('idleTitle', { m: cards.idleMinutes ?? 30 }))),
            h('div', { className: 'tb-desc' }, t('idleHint')),
            h('div', { className: 'tb-cardrow' },
              h('button', { className: 'tb-btn tb-primary tb-small', disabled: busy, onClick: () => act(() => post('handoff', { sessionId })) }, t('idleDo')),
              h('button', { className: 'tb-btn tb-small', disabled: busy, onClick: () => act(() => post('suggest/dismiss', { sessionId })) }, t('idleLater'))))));
      }
      if (notes.length === 0) return null;
      return h('div', { className: 'tb-cards' }, h('style', null, CSS), notes);
    }

    /** Trailing row mark for sessions linked to a task. */
    function TrailMark(props) {
      const sessionId = typeof props === 'string' ? props : props?.sessionId;
      const { state } = useSnapshot();
      if (sessionId === undefined || linkOf(state, sessionId) === undefined) return null;
      return h('span', { className: 'tb-chip', title: t0('markTitle') }, h(MarkIcon));
    }
    let t0 = key => key;

    return {
      inject: ['slots', 'locale', 'uiWorkspace', 'workspaces', 'sessions'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'task-board: dictionaries');
        const t = ctx.locale.bind(NS);
        t0 = t;
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 15, locale: NS, label: () => t('panel'),
        }, KanbanIcon));
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: PANEL_ID, locale: NS,
        }, props => h(BoardPage, { t, ctx, ...props })));
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock', id: 'task-board-cards', order: 20, locale: NS,
          inject: sessionId => ({ sessionId, t }),
        }, Cards));
        ctx.slots.inject('sidebar.session.row.trailing', () => ctx.slots.register({
          name: 'sidebar.session.row.trailing', id: 'task-board-mark', order: 5,
        }, TrailMark));
      },
    };
  },
});
