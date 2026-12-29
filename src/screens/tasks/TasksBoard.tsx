/** Task Management: the Main Board by task type and the Personnel Spotlight by person. */
import './tasks.css';
import { useEffect, useReducer, useState } from 'react';
import { RadarLoader } from '../../components/RadarLoader';
import { Stage } from '../../dc/Stage';
import type { ShellProps } from '../../dc/types';
import { GpmHeader } from '../../shell/GpmHeader';
import { Switch } from '../../shell/Soft';
import { refresh, useWork } from './data';
import { MainActions, MainBoard } from './MainBoard';
import { Spotlight } from './Spotlight';
import { Icon } from './parts';

export function TasksBoard(shell: ShellProps) {
  const work = useWork(), [view, setView] = useState<'main' | 'spot'>('spot'), main = view === 'main';
  // The time that is left goes on even when nothing changes.
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => { const id = window.setInterval(() => { if (!document.hidden) tick(); }, 30_000); return () => window.clearInterval(id); }, []);
  return (
    <Stage className="sc-tasks" onNavigate={shell.onNavigate}>
      <div className="tkroot">
        <GpmHeader {...shell} active="tasks" />
        <div className="tkbody">
          <div className="tkhd">
            <h1>Task Management{work.state === 'ready' && <span>{main ? `${work.tasks.length} ${work.tasks.length === 1 ? 'task' : 'tasks'}` : `${work.people.length} people`}</span>}</h1>
            <div className="tktabs" role="tablist" aria-label="View">
              <button type="button" role="tab" aria-selected={main} onClick={() => setView('main')}><Icon d="M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z" />Main Board</button>
              <button type="button" role="tab" aria-selected={!main} onClick={() => setView('spot')}><Icon d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.600-6 8-6s8 2 8 6" />Personnel Spotlight</button>
            </div>
            {main && work.state === 'ready' && <MainActions work={work} />}
          </div>
          {work.state === 'ready' ? <Switch id={view}>{main ? <MainBoard work={work} /> : <Spotlight work={work} />}</Switch>
            : work.state === 'loading' ? <div className="tkwait"><RadarLoader /></div>
              : <div className="tkwait" role="alert"><p>The tasks did not load.</p><button type="button" onClick={() => void refresh(true)}>Try again</button></div>}
        </div>
      </div>
    </Stage>
  );
}

export default TasksBoard;
