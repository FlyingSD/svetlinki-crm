/**
 * Fix: Add isActive: true to all admin/teacher users
 * Run with: node scripts/fix-users-isActive.js
 */

const admin = require('firebase-admin');

// Use Application Default Credentials (works with firebase login)
admin.initializeApp({
  projectId: 'your-firebase-project'
});

const db = admin.firestore();

async function fixUsers() {
  console.log('🔧 Adding isActive: true to admin/teacher users...\n');

  const usersSnapshot = await db.collection('users').get();
  let updated = 0;

  for (const doc of usersSnapshot.docs) {
    const data = doc.data();

    if (data.role === 'admin' || data.role === 'teacher') {
      if (data.isActive !== true) {
        await doc.ref.update({ isActive: true });
        console.log(`✅ ${data.email} (${data.role}) -> isActive: true`);
        updated++;
      } else {
        console.log(`⏭️  ${data.email} already has isActive: true`);
      }
    }
  }

  console.log(`\n🎉 Done! Updated ${updated} users.`);
  process.exit(0);
}

fixUsers().catch(err => {
  console.error('❌ Error:', err);
  process.exit(1);
});
