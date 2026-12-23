import { isPartialDay, isRated, mealAllowance, mealPlaces, mileageRate, needsPeople, OTHER_PLACE, ratedAmount, type Rates, type Trip } from "@/lib/expenses/rates";
import { dollars, type LineForm } from "@/lib/expenses/view";

type Props = { form: LineForm; trip: Trip; rates: Rates; onChange: (changes: Partial<LineForm>) => void };

function TextField({ id, label, value, placeholder, onChange }: { id: string; label: string; value: string; placeholder: string; onChange: (value: string) => void }) {
  return (
    <div className="training-form__field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="text" className="training-form__time" maxLength={200} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

/** How the amount is worked out, or what it still needs. */
function RatedAmount({ form, trip, rates }: Omit<Props, "onChange">) {
  const isMileage = form.category === "mileage";
  const line = { category: form.category as never, date: form.date, place: form.place, partialDay: form.partialDay, miles: Number(form.miles) || null };
  const amount = ratedAmount(line, trip, rates);
  const rate = mileageRate(rates, form.date);
  const isReady = form.date && (isMileage ? form.miles : form.place);
  const how = isMileage ? `${form.miles} miles at $${rate} a mile, the IRS rate.` : isPartialDay(line, trip) ? "75% of the federal rate: the first or last day of travel." : "The federal rate for a full day.";
  const missing = isReady ? "There is no rate for this yet. Ask an admin to add it under Expense policy." : `Worked out from the date and the ${isMileage ? "miles" : "place"}.`;
  return (
    <div className="training-form__field" role="group" aria-labelledby="line-rated-label">
      <span id="line-rated-label" className="expense-form__label">
        Amount
      </span>
      <output>{amount === null ? "Not yet" : dollars(amount)}</output>
      <span className="expense-form__hint">{amount === null ? missing : how}</span>
    </div>
  );
}

/** The details some categories need: people, place, drive, or nights. */
export function ExpenseCategoryFields({ form, trip, rates, onChange }: Props) {
  const { category } = form;
  const isMeal = category === "perDiem" || category === "travelMeal";
  const allowance = mealAllowance({ date: form.date, place: form.place, partialDay: form.partialDay }, trip, rates);
  return (
    <>
      {isMeal && (
        <div className="training-form__field">
          <label htmlFor="line-place">Place</label>
          <select id="line-place" className="training-form__time" value={form.place} onChange={(event) => onChange({ place: event.target.value })}>
            <option value="">Choose a place</option>
            {[...mealPlaces(rates), ...(category === "travelMeal" ? [OTHER_PLACE] : [])].map((place) => (
              <option key={place}>{place}</option>
            ))}
          </select>
          <span className="expense-form__hint">
            {category === "perDiem" ? "Where you were that day. An admin can add places." : allowance !== null && `The federal rate here is ${dollars(allowance)} for that day.`}
          </span>
        </div>
      )}
      {isMeal && trip.period === "month" && (
        <div className="training-form__field">
          <label className="expense-form__check">
            <input type="checkbox" checked={form.partialDay} onChange={(event) => onChange({ partialDay: event.target.checked })} /> First or last day of travel
          </label>
        </div>
      )}
      {category === "mileage" && (
        <>
          <TextField id="line-route-from" label="Drove from" placeholder="For example Office, Miami" value={form.routeFrom} onChange={(routeFrom) => onChange({ routeFrom })} />
          <TextField id="line-route-to" label="Drove to" placeholder="For example Port of Tampa" value={form.routeTo} onChange={(routeTo) => onChange({ routeTo })} />
          <div className="training-form__field">
            <label htmlFor="line-miles">Miles</label>
            <input
              id="line-miles"
              type="number"
              inputMode="decimal"
              min="0.1"
              step="0.1"
              className="training-form__time"
              value={form.miles}
              onChange={(event) => onChange({ miles: event.target.value })}
            />
            <span className="expense-form__hint">There and back, if you drove both ways. Add parking and tolls as their own expenses.</span>
          </div>
        </>
      )}
      {category === "lodging" && (
        <div className="training-form__field">
          <label htmlFor="line-nights">Nights</label>
          <input
            id="line-nights"
            type="number"
            inputMode="numeric"
            min="1"
            step="1"
            className="training-form__time"
            value={form.nights}
            onChange={(event) => onChange({ nights: event.target.value })}
          />
        </div>
      )}
      {needsPeople(category) && (
        <div className="training-form__field expense-form__wide">
          <label htmlFor="line-people">Who was there</label>
          <input
            id="line-people"
            type="text"
            className="training-form__time"
            maxLength={500}
            placeholder="Names, and the company of anyone from outside MONIP"
            value={form.people}
            onChange={(event) => onChange({ people: event.target.value })}
          />
        </div>
      )}
      {isRated(category) && <RatedAmount form={form} trip={trip} rates={rates} />}
    </>
  );
}
