const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const store = require('../models/store');
const { generateId } = require('../utils/helpers');
const { ConflictError, ValidationError } = require('../middleware/errorHandler');

/**
 * Authentication Service
 * 
 * PostgreSQL Migration:
 * - Replace store operations with Sequelize ORM calls
 * - Use transactions for register (user + profile creation)
 */
class AuthService {
  /**
   * Register a new user
   * PostgreSQL: Use transaction to create User + (Doctor|Patient) record atomically
   */
  async register({ email, password, firstName, lastName, role, phone, specialization, experience, dateOfBirth, bloodGroup }) {
    // PostgreSQL: const existing = await User.findOne({ where: { email } });
    const existing = store.findOneByField('users', 'email', email);
    if (existing) {
      throw new ConflictError('Email already registered');
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const userId = generateId();

    // PostgreSQL: await sequelize.transaction(async (t) => { ... });
    const user = store.add('users', {
      id: userId,
      email,
      password: hashedPassword,
      firstName,
      lastName,
      role,
      phone: phone || null,
    });

    // Create role-specific profile
    if (role === 'doctor') {
      store.add('doctors', {
        id: generateId(),
        userId,
        specialization: specialization || 'General',
        experience: experience || 0,
        isAvailable: true,
      });
    } else if (role === 'patient') {
      store.add('patients', {
        id: generateId(),
        userId,
        dateOfBirth: dateOfBirth || null,
        bloodGroup: bloodGroup || null,
      });
    }

    const token = this.generateToken(user);
    const { password: _, ...userWithoutPassword } = user;

    return { user: userWithoutPassword, token };
  }

  /**
   * Login user
   * PostgreSQL: const user = await User.findOne({ where: { email } });
   */
  async login(email, password) {
    const user = store.findOneByField('users', 'email', email);
    if (!user) {
      throw new ValidationError('Invalid email or password');
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      throw new ValidationError('Invalid email or password');
    }

    const token = this.generateToken(user);
    const { password: _, ...userWithoutPassword } = user;

    // Attach profile info
    let profile = null;
    if (user.role === 'doctor') {
      profile = store.findOneByField('doctors', 'userId', user.id);
    } else if (user.role === 'patient') {
      profile = store.findOneByField('patients', 'userId', user.id);
    }

    return { user: { ...userWithoutPassword, profile }, token };
  }

  /**
   * Generate JWT token
   */
  generateToken(user) {
    return jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );
  }
}

module.exports = new AuthService();
