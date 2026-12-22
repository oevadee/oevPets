import { DOSE_NOTE, type Repeat } from '@oevpets/core';
import type { ScheduleForm } from '@oevpets/data';
import { Button, Segmented, TextField } from 'oev-design-system/web';

const REPEATS: { value: Repeat; label: string }[] = [
  { value: 'days', label: 'Days' },
  { value: 'weeks', label: 'Weeks' },
  { value: 'months', label: 'Months' },
  { value: 'as_needed', label: 'As needed' },
];

/** The dose and when it is given. */
export function ScheduleFields({ form }: { form: ScheduleForm }) {
  const { fields, errors, edit } = form;
  return (
    <>
      <TextField label="Dose" autoComplete="off" placeholder="1 tablet" value={fields.dose} onChangeText={(dose) => edit({ dose })} note={DOSE_NOTE} error={errors.dose} />
      <Segmented label="Repeats by" value={fields.repeat} onChange={(repeat) => edit({ repeat })} options={REPEATS} />
      {fields.repeat === 'as_needed' ? null : (
        <>
          <TextField label={`Every how many ${fields.repeat}`} inputMode="numeric" autoComplete="off" value={fields.every} onChangeText={(every) => edit({ every })} error={errors.every} />
          <div className="row end">
            {fields.times.map((time, index) => (
              <div key={index} className="row end">
                <TextField label={index ? `Time ${index + 1}` : 'Time'} type="time" value={time} onChangeText={(next) => form.setTime(index, next)} />
                {fields.times.length > 1 ? (
                  <Button variant="quiet" label="Remove" aria-label={`Remove ${time}`} onPress={() => form.removeTime(index)} />
                ) : null}
              </div>
            ))}
            {fields.times.length < 8 ? <Button variant="soft" label="Add a time" onPress={form.addTime} /> : null}
          </div>
          {errors.times ? <p role="alert" className="oev-error">{errors.times}</p> : null}
        </>
      )}
      <div className="fields">
        <TextField label="First day" type="date" min={form.earliest} value={fields.startsOn} onChangeText={(startsOn) => edit({ startsOn })} error={errors.startsOn} />
        <TextField label="Last day" type="date" min={fields.startsOn} value={fields.endsOn ?? ''} onChangeText={(day) => edit({ endsOn: day || null })} note="Leave it empty when it goes on." error={errors.endsOn} />
      </div>
    </>
  );
}
