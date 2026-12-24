
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "pets": {
          Tables: {
            "blocks": {
                  Row: {
                    "blocked": string,"blocker": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked": string,"blocker": string,"created_at"?: string
                  }
                  Update: {
                    "blocked"?: string,"blocker"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocks_blocked_fkey"
      columns: ["blocked"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "blocks_blocker_fkey"
      columns: ["blocker"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"comments": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"post_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id": string,"post_id": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"post_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"doses": {
                  Row: {
                    "at": string,"created_at": string,"deleted_at": string | null,"dose": string,"given_by": string | null,"household_id": string,"id": string,"medicine_id": string,"schedule_id": string | null,"slot_day": string | null,"slot_time": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at": string,"created_at"?: string,"deleted_at"?: string | null,"dose": string,"given_by"?: string | null,"household_id": string,"id": string,"medicine_id": string,"schedule_id"?: string | null,"slot_day"?: string | null,"slot_time"?: string | null,"status": string,"updated_at"?: string
                  }
                  Update: {
                    "at"?: string,"created_at"?: string,"deleted_at"?: string | null,"dose"?: string,"given_by"?: string | null,"household_id"?: string,"id"?: string,"medicine_id"?: string,"schedule_id"?: string | null,"slot_day"?: string | null,"slot_time"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "doses_given_by_fkey"
      columns: ["given_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "doses_household_id_medicine_id_fkey"
      columns: ["household_id","medicine_id"]
isOneToOne: false
      referencedRelation: "medicines"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "doses_household_id_medicine_id_schedule_id_fkey"
      columns: ["household_id","medicine_id","schedule_id"]
isOneToOne: false
      referencedRelation: "med_schedules"
      referencedColumns: ["household_id","medicine_id","id"]
    }
                  ]
                },"feeding_plans": {
                  Row: {
                    "archived_at": string | null,"at": string,"created_at": string,"food_id": string,"grams": number,"household_id": string,"id": string,"pet_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"at": string,"created_at"?: string,"food_id": string,"grams": number,"household_id": string,"id": string,"pet_id": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"at"?: string,"created_at"?: string,"food_id"?: string,"grams"?: number,"household_id"?: string,"id"?: string,"pet_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "feeding_plans_household_id_food_id_fkey"
      columns: ["household_id","food_id"]
isOneToOne: false
      referencedRelation: "food_list"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "feeding_plans_household_id_food_id_fkey"
      columns: ["household_id","food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "feeding_plans_household_id_pet_id_fkey"
      columns: ["household_id","pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"feedings": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"fed_at": string,"fed_by": string | null,"food_id": string,"grams": number,"household_id": string,"id": string,"pet_id": string,"plan_day": string | null,"plan_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"fed_at": string,"fed_by"?: string | null,"food_id": string,"grams": number,"household_id": string,"id": string,"pet_id": string,"plan_day"?: string | null,"plan_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"fed_at"?: string,"fed_by"?: string | null,"food_id"?: string,"grams"?: number,"household_id"?: string,"id"?: string,"pet_id"?: string,"plan_day"?: string | null,"plan_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "feedings_fed_by_fkey"
      columns: ["fed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "feedings_household_id_food_id_fkey"
      columns: ["household_id","food_id"]
isOneToOne: false
      referencedRelation: "food_list"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "feedings_household_id_food_id_fkey"
      columns: ["household_id","food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "feedings_household_id_pet_id_fkey"
      columns: ["household_id","pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "feedings_household_id_plan_id_fkey"
      columns: ["household_id","plan_id"]
isOneToOne: false
      referencedRelation: "feeding_plans"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"fit_checks": {
                  Row: {
                    "checked_on": string,"created_at": string,"created_by": string | null,"deleted_at": string | null,"household_id": string,"id": string,"item_id": string,"pet_id": string,"result": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_on": string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"household_id": string,"id": string,"item_id": string,"pet_id": string,"result": string
                  }
                  Update: {
                    "checked_on"?: string,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"household_id"?: string,"id"?: string,"item_id"?: string,"pet_id"?: string,"result"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fit_checks_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "fit_checks_household_id_item_id_fkey"
      columns: ["household_id","item_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "fit_checks_household_id_pet_id_fkey"
      columns: ["household_id","pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"food_stock": {
                  Row: {
                    "created_at": string,"created_by": string | null,"food_id": string,"grams": number,"household_id": string,"id": string,"kind": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"food_id": string,"grams": number,"household_id": string,"id": string,"kind": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"food_id"?: string,"grams"?: number,"household_id"?: string,"id"?: string,"kind"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "food_stock_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "food_stock_household_id_food_id_fkey"
      columns: ["household_id","food_id"]
isOneToOne: false
      referencedRelation: "food_list"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "food_stock_household_id_food_id_fkey"
      columns: ["household_id","food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"foods": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"household_id": string,"id": string,"is_treat": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"household_id": string,"id": string,"is_treat"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"household_id"?: string,"id"?: string,"is_treat"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "foods_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"friendships": {
                  Row: {
                    "accepted_at": string | null,"addressee": string,"created_at": string,"requester": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"addressee": string,"created_at"?: string,"requester": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"addressee"?: string,"created_at"?: string,"requester"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "friendships_addressee_fkey"
      columns: ["addressee"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "friendships_requester_fkey"
      columns: ["requester"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"hearts": {
                  Row: {
                    "created_at": string,"post_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"post_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"post_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "hearts_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "hearts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"household_invites": {
                  Row: {
                    "code": string,"created_by": string | null,"expires_at": string,"household_id": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_by"?: string | null,"expires_at"?: string,"household_id": string,"used_at"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_by"?: string | null,"expires_at"?: string,"household_id"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "household_invites_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "household_invites_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"household_members": {
                  Row: {
                    "household_id": string,"joined_at": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "household_id": string,"joined_at"?: string,"role"?: string,"user_id": string
                  }
                  Update: {
                    "household_id"?: string,"joined_at"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "household_members_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "household_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"households": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"time_zone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"time_zone": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"time_zone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"item_pets": {
                  Row: {
                    "household_id": string,"item_id": string,"pet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "household_id": string,"item_id": string,"pet_id": string
                  }
                  Update: {
                    "household_id"?: string,"item_id"?: string,"pet_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "item_pets_household_id_item_id_fkey"
      columns: ["household_id","item_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "item_pets_household_id_pet_id_fkey"
      columns: ["household_id","pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"items": {
                  Row: {
                    "created_at": string,"fit_days": number | null,"gear_type": string | null,"household_id": string,"id": string,"kind": string,"material": string,"name": string,"photo_path": string | null,"retired_at": string | null,"size": string,"updated_at": string,"wash_days": number | null,"washable": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"fit_days"?: number | null,"gear_type"?: string | null,"household_id": string,"id": string,"kind": string,"material"?: string,"name": string,"photo_path"?: string | null,"retired_at"?: string | null,"size"?: string,"updated_at"?: string,"wash_days"?: number | null,"washable": boolean
                  }
                  Update: {
                    "created_at"?: string,"fit_days"?: number | null,"gear_type"?: string | null,"household_id"?: string,"id"?: string,"kind"?: string,"material"?: string,"name"?: string,"photo_path"?: string | null,"retired_at"?: string | null,"size"?: string,"updated_at"?: string,"wash_days"?: number | null,"washable"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "items_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"med_schedules": {
                  Row: {
                    "created_at": string,"dose": string,"ends_on": string | null,"every": number,"household_id": string,"id": string,"medicine_id": string,"repeat": string,"starts_on": string,"times": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dose": string,"ends_on"?: string | null,"every"?: number,"household_id": string,"id": string,"medicine_id": string,"repeat": string,"starts_on": string,"times": (string)[]
                  }
                  Update: {
                    "created_at"?: string,"dose"?: string,"ends_on"?: string | null,"every"?: number,"household_id"?: string,"id"?: string,"medicine_id"?: string,"repeat"?: string,"starts_on"?: string,"times"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "med_schedules_household_id_medicine_id_fkey"
      columns: ["household_id","medicine_id"]
isOneToOne: false
      referencedRelation: "medicines"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"medicines": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"household_id": string,"id": string,"name": string,"note": string | null,"pet_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"household_id": string,"id": string,"name": string,"note"?: string | null,"pet_id": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"household_id"?: string,"id"?: string,"name"?: string,"note"?: string | null,"pet_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "medicines_household_id_pet_id_fkey"
      columns: ["household_id","pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"pet_measurements": {
                  Row: {
                    "created_at": string,"created_by": string | null,"deleted_at": string | null,"household_id": string,"id": string,"kind": string,"measured_on": string,"pet_id": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"household_id": string,"id"?: string,"kind": string,"measured_on": string,"pet_id": string,"value": number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"household_id"?: string,"id"?: string,"kind"?: string,"measured_on"?: string,"pet_id"?: string,"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "pet_measurements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "pet_measurements_household_id_pet_id_fkey"
      columns: ["household_id","pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"pets": {
                  Row: {
                    "allergies": string,"archived_at": string | null,"birth_date": string | null,"birth_date_estimated": boolean,"breed": string,"created_at": string,"household_id": string,"id": string,"modules": NonNullable<Json>,"name": string,"photo_path": string | null,"species": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allergies"?: string,"archived_at"?: string | null,"birth_date"?: string | null,"birth_date_estimated"?: boolean,"breed"?: string,"created_at"?: string,"household_id": string,"id"?: string,"modules"?: NonNullable<Json>,"name": string,"photo_path"?: string | null,"species": string,"updated_at"?: string
                  }
                  Update: {
                    "allergies"?: string,"archived_at"?: string | null,"birth_date"?: string | null,"birth_date_estimated"?: boolean,"breed"?: string,"created_at"?: string,"household_id"?: string,"id"?: string,"modules"?: NonNullable<Json>,"name"?: string,"photo_path"?: string | null,"species"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pets_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"posts": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"pet_names": (string)[],"photo_path": string | null,"user_id": string,"walk_day": string | null,"walk_distance_m": number | null,"walk_id": string | null,"walk_minutes": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"id": string,"pet_names"?: (string)[],"photo_path"?: string | null,"user_id": string,"walk_day"?: string | null,"walk_distance_m"?: number | null,"walk_id"?: string | null,"walk_minutes"?: number | null
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"pet_names"?: (string)[],"photo_path"?: string | null,"user_id"?: string,"walk_day"?: string | null,"walk_distance_m"?: number | null,"walk_id"?: string | null,"walk_minutes"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "posts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "posts_walk_id_fkey"
      columns: ["walk_id"]
isOneToOne: false
      referencedRelation: "walks"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"display_name": string,"updated_at": string,"user_id": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"created_at"?: string,"display_name": string,"updated_at"?: string,"user_id": string,"username": string
                  }
                  Update: {
                    "avatar_path"?: string | null,"created_at"?: string,"display_name"?: string,"updated_at"?: string,"user_id"?: string,"username"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "author": string | null,"body": string,"comment_id": string | null,"created_at": string,"id": number,"photo_path": string | null,"post_id": string,"reason": string,"reporter": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author"?: string | null,"body": string,"comment_id"?: string | null,"created_at"?: string,"id"?: never,"photo_path"?: string | null,"post_id": string,"reason": string,"reporter"?: string | null
                  }
                  Update: {
                    "author"?: string | null,"body"?: string,"comment_id"?: string | null,"created_at"?: string,"id"?: never,"photo_path"?: string | null,"post_id"?: string,"reason"?: string,"reporter"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_author_fkey"
      columns: ["author"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "reports_reporter_fkey"
      columns: ["reporter"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"shown_pets": {
                  Row: {
                    "created_at": string,"household_id": string,"pet_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id": string,"pet_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string,"pet_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shown_pets_household_id_pet_id_fkey"
      columns: ["household_id","pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "shown_pets_household_id_user_id_fkey"
      columns: ["household_id","user_id"]
isOneToOne: false
      referencedRelation: "household_members"
      referencedColumns: ["household_id","user_id"]
    }
                  ]
                },"walk_pets": {
                  Row: {
                    "household_id": string,"pee": boolean,"pet_id": string,"poop": boolean,"walk_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "household_id": string,"pee"?: boolean,"pet_id": string,"poop"?: boolean,"walk_id": string
                  }
                  Update: {
                    "household_id"?: string,"pee"?: boolean,"pet_id"?: string,"poop"?: boolean,"walk_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "walk_pets_household_id_pet_id_fkey"
      columns: ["household_id","pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "walk_pets_household_id_walk_id_fkey"
      columns: ["household_id","walk_id"]
isOneToOne: false
      referencedRelation: "walks"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"walks": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"distance_m": number | null,"ended_at": string,"household_id": string,"id": string,"note": string,"started_at": string,"updated_at": string,"walker_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"distance_m"?: number | null,"ended_at": string,"household_id": string,"id": string,"note"?: string,"started_at": string,"updated_at"?: string,"walker_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"distance_m"?: number | null,"ended_at"?: string,"household_id"?: string,"id"?: string,"note"?: string,"started_at"?: string,"updated_at"?: string,"walker_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "walks_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "walks_walker_id_fkey"
      columns: ["walker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"wash_items": {
                  Row: {
                    "household_id": string,"item_id": string,"wash_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "household_id": string,"item_id": string,"wash_id": string
                  }
                  Update: {
                    "household_id"?: string,"item_id"?: string,"wash_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wash_items_household_id_item_id_fkey"
      columns: ["household_id","item_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "wash_items_household_id_wash_id_fkey"
      columns: ["household_id","wash_id"]
isOneToOne: false
      referencedRelation: "washes"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"washes": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"household_id": string,"id": string,"washed_by": string | null,"washed_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"household_id": string,"id": string,"washed_by"?: string | null,"washed_on": string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"household_id"?: string,"id"?: string,"washed_by"?: string | null,"washed_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "washes_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "washes_washed_by_fkey"
      columns: ["washed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                }
          }
          Views: {
            "food_list": {
                  Row: {
                    "household_id": string,"id": string,"is_treat": boolean,"left_grams": number | null,"name": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "foods_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "accept_friend":
{ Args: { "p_user": string }; Returns: string
                           },
"add_comment":
{ Args: { "p_body": string,"p_id": string,"p_post": string }; Returns: undefined
                           },
"block_person":
{ Args: { "p_user": string }; Returns: undefined
                           },
"change_schedule":
{ Args: { "p_dose": string,"p_ends_on": string,"p_every": number,"p_id": string,"p_old": string,"p_repeat": string,"p_starts_on": string,"p_times": (string)[] }; Returns: undefined
                           },
"create_household":
{ Args: { "p_id": string,"p_name": string,"p_time_zone": string }; Returns: undefined
                           },
"create_invite":
{ Args: { "p_household": string }; Returns: {
              "code": string,"expires_at": string
            }[]
                           },
"delete_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"delete_comment":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_dose":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_feeding":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_post":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_walk":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_wash":
{ Args: { "p_id": string }; Returns: undefined
                           },
"export_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"feed":
{ Args: { "p_before"?: string }; Returns: {
              "avatar_path": string,"body": string,"comments": number,"created_at": string,"display_name": string,"hearted": boolean,"hearts": number,"id": string,"pet_names": (string)[],"photo_path": string,"user_id": string,"username": string,"walk_day": string,"walk_distance_m": number,"walk_minutes": number
            }[]
                           },
"friend_pets":
{ Args: Record<PropertyKey, never>; Returns: {
              "breed": string,"friend_id": string,"id": string,"name": string,"photo_path": string,"species": string
            }[]
                           },
"households_of_only":
{ Args: { "p_user": string }; Returns: string[]
                           },
"join_household":
{ Args: { "p_code": string }; Returns: string
                           },
"leave_pets":
{ Args: { "p_user": string }; Returns: boolean
                           },
"my_friends":
{ Args: Record<PropertyKey, never>; Returns: {
              "avatar_path": string,"display_name": string,"state": string,"user_id": string,"username": string
            }[]
                           },
"my_other_apps":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"my_profile":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_settings":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"post_comments":
{ Args: { "p_post": string }; Returns: {
              "avatar_path": string,"body": string,"created_at": string,"display_name": string,"id": string,"user_id": string,"username": string
            }[]
                           },
"remove_friend":
{ Args: { "p_user": string }; Returns: undefined
                           },
"remove_from_household":
{ Args: { "p_household": string,"p_user": string }; Returns: string
                           },
"report":
{ Args: { "p_comment": string,"p_post": string,"p_reason": string }; Returns: undefined
                           },
"request_friend":
{ Args: { "p_username": string }; Returns: string
                           },
"save_dose":
{ Args: { "p_at": string,"p_by": string,"p_day": string,"p_dose": string,"p_household": string,"p_id": string,"p_medicine": string,"p_new": boolean,"p_offline": boolean,"p_schedule": string,"p_status": string,"p_time": string }; Returns: {
              "at": string,
"created_at": string,
"deleted_at": string | null,
"dose": string,
"given_by": string | null,
"household_id": string,
"id": string,
"medicine_id": string,
"schedule_id": string | null,
"slot_day": string | null,
"slot_time": string | null,
"status": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "doses"
        isOneToOne: false
        isSetofReturn: true
      } },
"save_feeding":
{ Args: { "p_fed_at": string,"p_fed_by": string,"p_food": string,"p_grams": number,"p_household": string,"p_id": string,"p_new": boolean,"p_pet": string,"p_plan": string,"p_plan_day": string }; Returns: undefined
                           },
"save_item":
{ Args: { "p_fit_days": number,"p_gear_type": string,"p_household": string,"p_id": string,"p_kind": string,"p_material": string,"p_name": string,"p_new": boolean,"p_pets": (string)[],"p_size": string,"p_wash_days": number,"p_washable": boolean }; Returns: undefined
                           },
"save_profile":
{ Args: { "p_display_name": string,"p_username": string }; Returns: string
                           },
"save_settings":
{ Args: { "p_accent_theme"?: string,"p_preference"?: string,"p_seconds_ago"?: number }; Returns: Json
                           },
"save_walk":
{ Args: { "p_distance_m": number,"p_ended_at": string,"p_household": string,"p_id": string,"p_new": boolean,"p_note": string,"p_pets": Json,"p_started_at": string,"p_walker": string }; Returns: undefined
                           },
"save_wash":
{ Args: { "p_household": string,"p_id": string,"p_items": (string)[],"p_washed_by": string,"p_washed_on": string }; Returns: undefined
                           },
"set_avatar":
{ Args: { "p_path": string }; Returns: string
                           },
"set_heart":
{ Args: { "p_on": boolean,"p_post": string }; Returns: undefined
                           },
"share_post":
{ Args: { "p_body": string,"p_id": string,"p_photo": boolean,"p_walk"?: string }; Returns: undefined
                           },
"start_profile":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"unblock_person":
{ Args: { "p_user": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "pets">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "pets": {
          Enums: {
            
          }
        }
} as const
