// @ts-nocheck
/** Task Management: the Main Board by task type and the Personnel Spotlight by person. */
import './tasks.css';
import { Stage } from '../../dc/Stage';
import { useEngine } from '../../dc/useEngine';
import type { ShellProps } from '../../dc/types';
import { GpmHeader } from '../../shell/GpmHeader';
import { Switch } from '../../shell/Soft';
import { TasksBoardEngine } from './engine';
import { MainActions, MainBoard, MainPopups } from './MainBoard';
import { Spotlight, SpotlightPopups } from './Spotlight';
import { Icon } from './parts';

export function TasksBoard(shell: ShellProps) {
  const eng = useEngine(() => new TasksBoardEngine({ lang: shell.lang }));
  const v = eng.renderVals();
  const main = v.view === 'main';
  return (
    <Stage className="sc-tasks" onNavigate={shell.onNavigate}>
      <div className="tkroot">
        <GpmHeader {...shell} active="tasks" />
        <div className="tkbody">
          <div className="tkhd">
            <h1>Task Management<span>{main ? `${v.total} tasks` : `${v.peopleN} people`}</span></h1>
            <div className="tktabs" role="tablist" aria-label="View">
              <button type="button" role="tab" aria-selected={main} onClick={v.goMain}><Icon d="M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z" />Main Board</button>
              <button type="button" role="tab" aria-selected={!main} onClick={v.goSpot}><Icon d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.600-6 8-6s8 2 8 6" />Personnel Spotlight</button>
            </div>
            {main && <MainActions v={v} />}
          </div>
          <Switch id={v.view}>{main ? <MainBoard v={v} /> : <Spotlight v={v} />}</Switch>
        </div>
        <MainPopups v={v} />
        <SpotlightPopups v={v} />
      </div>
    </Stage>
  );
}

export default TasksBoard;
