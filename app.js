const express = require('express');
const mysql = require('mysql2');
const app = express();

// Set up view engine
app.set('view engine', 'ejs');

// Enable static files
app.use(express.static('public'));

// Enable form processing
app.use(express.urlencoded({ extended: false }));

// ── DATABASE CONNECTION ──────────────────────────────────────
const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'root',                      // Change if your MySQL has a password
    database: 'c237_studentlistapp'
});

connection.connect((error) => {
    if (error) {
        console.error('Error connecting to MySQL:', error);
        return;
    }
    console.log('Connected to MySQL successfully!');
});

// ── ROUTES ──────────────────────────────────────────────────

// GET / — Display all students
app.get('/', (req, res) => {
    const sql = 'SELECT * FROM student';
    connection.query(sql, (error, results) => {
        if (error) {
            console.error('Database query error:', error.message);
            return res.send('Error retrieving students');
        }
        res.render('index', { students: results });
    });
});

// GET /student/:id — Display one student by ID
app.get('/student/:id', (req, res) => {
    // Extract the student ID from the request parameters
    const studentId = req.params.id;
    const sql = 'SELECT * FROM student WHERE studentId = ?';
    // Fetch data from MySQL based on the student ID
    connection.query(sql, [studentId], (error, results) => {
        if (error) {
            console.error('Database query error:', error.message);
            return res.send('Error retrieving student by ID');
        }
        // Check if any student with the given ID was found
        if (results.length > 0) {
            // Render HTML page with the student data
            res.render('student', { student: results[0] });
        } else {
            // If no student with the given ID was found
            res.send('Student not found');
        }
    });
});

// GET /addStudent — Display the add student form
app.get('/addStudent', (req, res) => {
    res.render('addStudent');
});

// POST /addStudent — Add new student into the database
app.post('/addStudent', (req, res) => {
    // Extract student data from the request body
    const { name, dob, contact, image } = req.body;
    const sql = 'INSERT INTO student (name, dob, contact, image) VALUES (?, ?, ?, ?)';
    // Insert the new student into the database
    connection.query(sql, [name, dob, contact, image], (error, results) => {
        if (error) {
            // Handle any error that occurs during the database operation
            console.error('Error adding student:', error);
            res.send('Error adding student');
        } else {
            // Send a success response
            res.redirect('/');
        }
    });
});

// ── START SERVER ────────────────────────────────────────────
app.listen(3000, () => {
    console.log('StudentListApp running on http://localhost:3000');
});
