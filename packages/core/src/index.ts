/** What both apps share. Nothing here may import React, React Native or a browser API. */
export { createAccount, type Account, type Client, type SignInResult, type SignUpResult } from './account';
export type { Database } from './database';
export { checkEmail, checkPassword, MIN_PASSWORD, signInMessages, signUpMessages } from './credentials';
export { checkDisplayName, checkUsername, cleanUsername, profileMessages, type Profile, type SaveProfileResult } from './profile';
export { addDays, age, dayIn, isDay, mondayOf, today, type Day } from './dates';
export { CloudError } from './errors';
export {
  checkHouseholdName, createHouseholds, formatCode, isOwner, joinMessages, LAST_OWNER,
  type Household, type Households, type Invite, type JoinResult, type LeaveResult, type Person, type Role,
} from './households';
export { formatMeasurement, measurementName, measurementUnit, parseMeasurement, type MeasurementKind } from './measurements';
export { createOutbox, type KeyValue, type Outbox, type Waiting } from './outbox';
export {
  checkPet, createPets, describePet, newPet,
  type Measurement, type Pet, type PetDraft, type PetErrors, type Pets,
} from './pets';
export {
  hasModule, speciesList, speciesOf,
  type Availability, type GearType, type Module, type ModuleChoices, type Species,
} from './species';
export {
  createWalks, describeNeeds, formatDistance, formatMinutes, newWalk, readWalk, walkFields, walkMinutes, withWrites,
  type Walk, type WalkErrors, type WalkFields, type WalkPet, type Walks, type WalkWrite,
} from './walks';
export {
  byWalker, describeTotals, formatMetric, metricNames, ofPet, STATS_WEEKS, totals, walkDay, weekly,
  type Metric, type Totals, type Week,
} from './walkStats';
export {
  checkFoodName, createFoods, feedAsPlanned, formatGrams, lastsUntil, mealsOf, parseGrams, readFeeding, withFed, withFeedings,
  type Feeding, type FeedingErrors, type FeedingFields, type FeedingWrite, type Food, type FoodDraft, type Foods, type Meal,
  type Plan, type StockKind,
} from './food';
