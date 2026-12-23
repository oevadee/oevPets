/** What both apps share. Nothing here may import React, React Native or a browser API. */
export { createAccount, DB, type Account, type Client, type SignInResult, type SignUpResult } from './account';
export { createAccountData, describeLeaving, describeLogin, type AccountData } from './accountData';
export type { Database } from './database';
export { checkEmail, checkPassword, MIN_PASSWORD, signInMessages, signUpMessages } from './credentials';
export { checkDisplayName, checkUsername, cleanUsername, profileMessages, type Profile, type SaveProfileResult } from './profile';
export { addDays, age, dayIn, isDay, momentIn, mondayOf, today, type Day } from './dates';
export { CloudError } from './errors';
export {
  BLOCK_NOTE, createFriends, REMOVE_NOTE, requestMessages, SHOWN_NOTE,
  type Friend, type FriendPet, type Friends, type FriendState, type RequestResult,
} from './friends';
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
  checkWords, createPosts, DELETE_POST_NOTE, describeSharedWalk, PAGE, REPORT_NOTE, reportReasons, SHARE_PHOTO_NOTE, SHARE_WALK_NOTE,
  type Comment, type Post, type PostDraft, type Posts, type ReportReason, type SharedWalk,
} from './posts';
export {
  collarHint, gearFor, gearNames, hasModule, isWorn, speciesList, speciesOf,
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
export {
  checkMedicine, createMeds, describeTaken, DOSE_DAYS, DOSE_NOTE, dosesOf, dosesToday, DOUBLE_DOSE, earliestChange, mayBeDouble,
  OFFLINE_DOSE, readSchedule, VET_ADVICE, withDoses,
  type Dose, type DoseState, type DoseWrite, type DueDose, type Medicine, type MedicineErrors, type Meds, type ScheduleErrors,
  type ScheduleFields,
} from './meds';
export {
  describeRepeat, lastDose, nextDose, plannedDoses,
  type PlannedDose, type Repeat, type Schedule, type Slot,
} from './medSchedule';
export { createSettingsCall } from './settings';
export { MAX_REMINDERS, planReminders, type Reminder, type ReminderChoice, type ReminderInput } from './reminders';
export {
  createItems, describeWashing, fitDaysFor, fitDue, fitNames, fitNote, itemFields, lastFit, newItem, readItem, upkeepOf, WASH_DAYS, washNote,
  withWashes,
  type Fit, type FitCheck, type Item, type ItemErrors, type ItemFields, type ItemKind, type Items, type Upkeep, type Wash,
  type WashWrite,
} from './items';
