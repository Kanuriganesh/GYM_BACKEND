const express = require("express")
const path = require("path")
const { open } = require("sqlite")
const sqlite3 = require("sqlite3")
const { addDays, format, parseISO ,isBefore ,isEqual} = require("date-fns");
const { error } = require("console");
const { waitForDebugger } = require("inspector");
let db = null;
const dbpath = path.join(__dirname, "gymrat.db")
const app = express()
app.use(express.json())
const initilizingDBAndServer = async () => {
     db = await open({
          filename: dbpath,
          driver: sqlite3.Database
     })
     app.listen(3000, () => {
          console.log("This server is running is http://localhost:3000")
     })
}
initilizingDBAndServer()

//1 Posting the members details 
app.post("/members", async (req, res) => {
     const { name, email, join_date } = req.body;
     console.log(name, email, join_date)
     try {
          const postingTheData = `
            insert into members (name , email, join_date)
            values(
              '${name}' , '${email}', '${join_date}'
            )
         `
          const dbResponse = await db.run(postingTheData)
          res.send(dbResponse)
     }
     catch (err) {
          console.log(err.message)
     }
})

//2 Posting the memberships to the database 
app.post("/memberships", async (req, res) => {
     try {
          const { member_id, type, start_date } = req.body;
          let value
          if (type === "monthly") {
               value = 31
          }
          else if (type === "quarterly") {
               value = 124
          }
          else if (type === "yearly") {
               value = 365
          }
          // calculate end_date
          const startDateObj = new Date(start_date);
          const endDateObj = addDays(startDateObj, value);
          const end_date = format(endDateObj, "yyyy-MM-dd");
          const userValidity = `
            select 
            * 
            from 
            members 
            where 
            id = ${member_id}
           
          `
          const dbResponse = await db.get(userValidity)
          if (dbResponse !== undefined) {
               const insertingTheMembership = `
             insert into memberships (member_id,type,start_date,end_date)
             values(
                 ${member_id}, 
                 '${type}', 
                 '${start_date}',
                 '${end_date}'
             )
           `
               const dbResponse = await db.run(insertingTheMembership)
               console.log(dbResponse)
               dbResponse ? res.send(dbResponse) : res.send(error.message)
          }
          else {
               res.send("User not found Bro")
          }
     }
     catch (err) {
          console.log(err.message)
     }
})

//3 Posting the workouts data to the table 
app.post("/workouts", async (req, res) => {
     try {
          const { member_id, workout_type, duration_minutes } = req.body;
          const userPremiumValidity = `
             select 
             * 
             from 
             memberships 
             where 
             member_id = ${member_id}
           `
          const dbResponse = await db.get(userPremiumValidity)
          if (dbResponse !== undefined) {
               const end_date = parseISO(dbResponse.end_date);  // "2025-08-17"
               const presentDate = new Date();
               const todayDate = format(presentDate, "yyyy-MM-dd")
               const today = parseISO(todayDate)
               if (isBefore(today, end_date) || isEqual(today, end_date)) {
                    const formattedDate = format(today, "yyyy-MM-dd");

                    const insertIntoWorkouts = `
                    INSERT INTO workouts (member_id, date, workout_type, duration_minutes)
                    VALUES (?, ?, ?, ?)
                    `;
                    const result = await db.run(insertIntoWorkouts, [
                         member_id,
                         formattedDate,
                         workout_type,
                         duration_minutes,
                    ]);
                    res.send({ message: "Workout added", workout_id: result.lastID });
               } else {
                    res.status(400).send("Membership expired");
               }
          }
     }
     catch (err) {
          console.log(err.message)
     }
})  

//4 Getting all the active members from the gym means we need to get the premium account holders 
app.get("/active-members",async(req,res)=>{
       try{
           const presentDate = new Date()
           const today = format(presentDate , "yyyy-MM-dd")
           const gettingPremuimAccounts= `
             select 
             DISTINCT members.name AS name
             from 
             memberships   
             INNER JOIN 
             members 
             ON 
             memberships.member_id = members.id
             where 
             end_date <= '${today}'
           
           ` 
           const dbResponse = await db.all(gettingPremuimAccounts) 
          res.send(dbResponse)
       } 
       catch(err){
           res.send(err.message)
       }
}
)  

//5 getting the details of the workout of the specific preson 
app.get("/workout-summary/:member_id" , async(req,res)=>{
      try{
          const {member_id} = req.params; 
          console.log(member_id) 
          const gettingDetailsAboutWorkout = `
             select 
              workout_type, 
              sum(duration_minutes) AS total_time 
             from 
             workouts
             where 
             member_id = ${member_id}   
             group by workout_type 
             
          `  
          const dbResponse = await db.all(gettingDetailsAboutWorkout)
          res.send(dbResponse)

      } 
      catch(err){
           res.send(err.message)
      }
})