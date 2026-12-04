import TimeSelect from '@lib/Common/TimeSelect';

import {
  EMPTY_INTERVAL,
  getDayIntervalErrors,
  getIntervalErrors
} from '../utils/availabilityHelpers';
import { dspAvailabilityTokens } from '../utils/dspAvailabilityTokens';

import DayToggleSwitch from './DayToggleSwitch';

import type {
  AvailabilityDayPayload,
  AvailabilityIntervalPayload
} from '@api/types/dspAvailability.dto';

type Props = {
  label: string;
  day: AvailabilityDayPayload;
  onChange: (next: AvailabilityDayPayload) => void;
};

export default function DayAvailabilityRow({ label, day, onChange }: Props) {
  const intervalErrors = getDayIntervalErrors(day);

  const updateInterval = (
    index: number,
    patch: Partial<AvailabilityIntervalPayload>
  ) => {
    onChange({
      ...day,
      intervals: day.intervals.map((interval, idx) =>
        idx === index ? { ...interval, ...patch } : interval
      )
    });
  };

  const addInterval = () => {
    if (
      day.intervals.some((interval) => getIntervalErrors(interval) !== null)
    ) {
      return;
    }

    onChange({
      ...day,
      intervals: [...day.intervals, { ...EMPTY_INTERVAL }]
    });
  };

  const removeInterval = (index: number) => {
    onChange({
      ...day,
      intervals: day.intervals.filter((_, idx) => idx !== index)
    });
  };

  const toggleActive = (isActive: boolean) => {
    onChange({
      ...day,
      isActive,
      intervals:
        isActive && !day.intervals.length
          ? [{ startTime: '08:00', endTime: '17:00' }]
          : day.intervals
    });
  };

  return (
    <div className={dspAvailabilityTokens.dayRow}>
      <div className={dspAvailabilityTokens.dayLabelCol}>
        <DayToggleSwitch
          checked={day.isActive}
          onChange={toggleActive}
          label={`Toggle ${label}`}
        />
        <span className={dspAvailabilityTokens.dayLabel}>{label}</span>
      </div>

      {!day.isActive ? (
        <div className={dspAvailabilityTokens.dayOffCol}>
          <span className={dspAvailabilityTokens.dayOffText}>Day off</span>
        </div>
      ) : (
        <div className={dspAvailabilityTokens.intervalsCol}>
          {day.intervals.map((interval, index) => (
            <div key={`${day.dayOfWeek}-${index}`} className="space-y-1">
              <div className={dspAvailabilityTokens.intervalRow}>
                <div className={dspAvailabilityTokens.intervalInputs}>
                  <div className="w-[124px]">
                    <TimeSelect
                      value={interval.startTime}
                      onChange={(time) =>
                        updateInterval(index, { startTime: time })
                      }
                      isISOString={false}
                      placeholder="1:00 AM"
                      parentClassName="!gap-0 w-full"
                      timeIntervals={15}
                    />
                  </div>
                  <span className={dspAvailabilityTokens.timeDash}>—</span>
                  <div className="w-[124px]">
                    <TimeSelect
                      value={interval.endTime}
                      onChange={(time) =>
                        updateInterval(index, { endTime: time })
                      }
                      isISOString={false}
                      placeholder="3:00 PM"
                      parentClassName="!gap-0 w-full"
                      timeIntervals={15}
                    />
                  </div>
                  {day.intervals.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeInterval(index)}
                      className={dspAvailabilityTokens.removeIntervalButton}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>

                {index === day.intervals.length - 1 ? (
                  <button
                    type="button"
                    disabled={day.intervals.some(
                      (entry) => getIntervalErrors(entry) !== null
                    )}
                    onClick={addInterval}
                    className={dspAvailabilityTokens.addMoreButton}
                  >
                    + Add more
                  </button>
                ) : null}
              </div>
              {intervalErrors[index] ? (
                <p className="text-xs text-red">{intervalErrors[index]}</p>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
