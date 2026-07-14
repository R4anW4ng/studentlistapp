const express = require('express');
const mysql = require('mysql2');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const app = express();

// Set up view engine
app.set('view engine', 'ejs');

// Enable static files
app.use(express.static('public'));

// Enable form processing
app.use(express.urlencoded({ extended: false }));

// ── FILE UPLOAD (PHOTO) SETUP ────────────────────────────────
const uploadDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
    fileFilter: (req, file, cb) => {
        const allowed = /jpeg|jpg|png|gif|webp/;
        const isAllowed = allowed.test(path.extname(file.originalname).toLowerCase()) && allowed.test(file.mimetype);
        cb(isAllowed ? null : new Error('Only image files are allowed'), isAllowed);
    }
});

// ── DATABASE CONNECTION ──────────────────────────────────────
const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'root',                      // Change if your MySQL has a password
    database: 'c237_studentlistapp',
    dateStrings: true                      // Return DATE columns as 'YYYY-MM-DD' strings, not shifted Date objects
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
app.post('/addStudent', upload.single('image'), (req, res) => {
    // Extract student data from the request body
    const { name, dob, contact } = req.body;
    const image = req.file ? req.file.filename : null;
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

// GET /editStudent/:id — Display the edit student form, pre-filled
app.get('/editStudent/:id', (req, res) => {
    const studentId = req.params.id;
    const sql = 'SELECT * FROM student WHERE studentId = ?';
    connection.query(sql, [studentId], (error, results) => {
        if (error) {
            console.error('Database query error:', error.message);
            return res.send('Error retrieving student by ID');
        }
        if (results.length > 0) {
            res.render('editStudent', { student: results[0] });
        } else {
            res.send('Student not found');
        }
    });
});

// POST /editStudent/:id — Update an existing student's details
app.post('/editStudent/:id', upload.single('image'), (req, res) => {
    const studentId = req.params.id;
    const { name, dob, contact } = req.body;

    // If a new photo was uploaded, replace the image column and delete the old file.
    // Otherwise keep whatever image is already stored.
    if (req.file) {
        const newImage = req.file.filename;
        const selectSql = 'SELECT image FROM student WHERE studentId = ?';
        connection.query(selectSql, [studentId], (selectError, selectResults) => {
            if (!selectError && selectResults.length > 0 && selectResults[0].image) {
                const oldImagePath = path.join(uploadDir, selectResults[0].image);
                fs.unlink(oldImagePath, () => {});
            }
            const updateSql = 'UPDATE student SET name = ?, dob = ?, contact = ?, image = ? WHERE studentId = ?';
            connection.query(updateSql, [name, dob, contact, newImage, studentId], (error) => {
                if (error) {
                    console.error('Error updating student:', error);
                    return res.send('Error updating student');
                }
                res.redirect('/student/' + studentId);
            });
        });
    } else {
        const updateSql = 'UPDATE student SET name = ?, dob = ?, contact = ? WHERE studentId = ?';
        connection.query(updateSql, [name, dob, contact, studentId], (error) => {
            if (error) {
                console.error('Error updating student:', error);
                return res.send('Error updating student');
            }
            res.redirect('/student/' + studentId);
        });
    }
});

// POST /deleteStudent/:id — Delete a student from the database
app.post('/deleteStudent/:id', (req, res) => {
    const studentId = req.params.id;
    const selectSql = 'SELECT image FROM student WHERE studentId = ?';
    connection.query(selectSql, [studentId], (selectError, selectResults) => {
        if (!selectError && selectResults.length > 0 && selectResults[0].image) {
            const imagePath = path.join(uploadDir, selectResults[0].image);
            fs.unlink(imagePath, () => {});
        }
        const deleteSql = 'DELETE FROM student WHERE studentId = ?';
        connection.query(deleteSql, [studentId], (error) => {
            if (error) {
                console.error('Error deleting student:', error);
                return res.send('Error deleting student');
            }
            res.redirect('/');
        });
    });
});

// ── START SERVER ────────────────────────────────────────────
app.listen(3000, () => {
    console.log('StudentListApp running on http://localhost:3000');
});
