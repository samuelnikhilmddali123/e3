/**
 * Secure CLI script to create an Employee account.
 * Keeps the admin dashboard strictly READ-ONLY.
 *
 * Usage (interactive):
 *   npm run create-employee
 *
 * Usage (environment variables):
 *   EMP_NAME="Ravi Kumar" EMP_USERNAME="ravi" EMP_PASSWORD="StrongPassword!" npm run create-employee
 */
require('dotenv').config();
const readline = require('readline');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');

function ask(rl, question) {
  return new Promise((resolve) => rl.question(question, (ans) => resolve(ans.trim())));
}

function askHidden(promptText) {
  return new Promise((resolve) => {
    process.stdout.write(promptText);
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let input = '';
    const onData = (ch) => {
      const code = ch.charCodeAt(0);
      if (ch === '\n' || ch === '\r' || ch === '\u0004') {
        stdin.setRawMode?.(wasRaw);
        stdin.pause();
        stdin.removeListener('data', onData);
        process.stdout.write('\n');
        resolve(input);
      } else if (ch === '\u0003') {
        process.exit(130);
      } else if (code === 127 || code === 8) {
        if (input.length > 0) {
          input = input.slice(0, -1);
          process.stdout.write('\b \b');
        }
      } else {
        input += ch;
        process.stdout.write('*');
      }
    };
    stdin.on('data', onData);
  });
}

async function run() {
  let name = process.env.EMP_NAME;
  let username = process.env.EMP_USERNAME;
  let password = process.env.EMP_PASSWORD;

  if (!name || !username || !password) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    if (!name) name = await ask(rl, 'Employee Full Name: ');
    if (!username) username = await ask(rl, 'Employee Username: ');
    rl.close();
    if (!password) {
      if (process.stdin.isTTY) {
        password = await askHidden('Employee Password (min 8 chars): ');
      } else {
        console.error('Error: EMP_PASSWORD env var is required in non-interactive mode.');
        process.exit(1);
      }
    }
  }

  username = String(username || '').trim().toLowerCase();
  name = String(name || '').trim();
  password = String(password || '');

  if (!name || name.length < 2) {
    console.error('Error: Name must be at least 2 characters.');
    process.exit(1);
  }
  if (!/^[a-z0-9._@-]{3,80}$/.test(username)) {
    console.error('Error: Username must be 3-40 characters (letters, numbers, ., _, -).');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('Error: Password must be at least 8 characters.');
    process.exit(1);
  }

  await connectDB();

  const existing = await User.findOne({ username });
  if (existing) {
    console.error(`Error: A user with username "${username}" already exists.`);
    await mongoose.disconnect();
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const employee = await User.create({
    name,
    username,
    passwordHash,
    role: 'employee',
  });

  console.log(`Employee account created successfully: ${employee.name} (@${employee.username}) [role=${employee.role}]`);
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('Failed to create employee account:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
