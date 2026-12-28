import {sqliteTable,integer,text,primaryKey,uniqueIndex} from "drizzle-orm/sqlite-core";
export const books=sqliteTable("books",{owner:text("owner").notNull().primaryKey(),revision:integer("revision").notNull(),samples:integer("samples").notNull()});
export const entries=sqliteTable("entries",{owner:text("owner").notNull(),id:text("id").notNull(),position:integer("position").notNull(),data:text("data").notNull()}, t=>[primaryKey({columns:[t.owner,t.id]})]);

export const staff=sqliteTable("staff",{
 owner:text("owner").notNull(), email:text("email").notNull(), name:text("name").notNull(), area:text("area").notNull()
},t=>[primaryKey({columns:[t.owner,t.email]})]);
export const activity=sqliteTable("activity",{
 owner:text("owner").notNull(), revision:integer("revision").notNull(), area:text("area").notNull(), actor:text("actor").notNull(), description:text("description").notNull(), at:text("at").notNull()
},t=>[primaryKey({columns:[t.owner,t.revision]})]);

export const profiles=sqliteTable("profiles",{
 owner:text("owner").notNull(),subject:text("subject").notNull(),email:text("email").notNull(),
 name:text("name").notNull(),phoneCheck:text("phone_check").notNull(),
 remembered:integer("remembered").notNull(),workId:text("work_id")
},t=>[primaryKey({columns:[t.owner,t.subject]}),uniqueIndex("profile_address").on(t.owner,t.email)]);
export const removedAccounts=sqliteTable("removed_accounts",{
 owner:text("owner").notNull(),subject:text("subject").notNull()
},t=>[primaryKey({columns:[t.owner,t.subject]})]);
export const employeeDetails=sqliteTable("employee_details",{
 owner:text("owner").notNull(),email:text("email").notNull(),
 phone:text("phone").notNull(),job:text("job").notNull(),joined:text("joined").notNull()
},t=>[primaryKey({columns:[t.owner,t.email]})]);
