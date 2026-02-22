import { initializeApp } from 'firebase/app'
import { getFirestore, collection, getDocs, query, limit } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "your-firebase-project.firebaseapp.com",
  projectId: "your-firebase-project",
  storageBucket: "your-firebase-project.firebasestorage.app",
  messagingSenderId: "712877270275",
  appId: "1:712877270275:web:a3e65f3c5e13e3ee96a555"
}

const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

const collections = ['students', 'parents', 'groups', 'payments', 'users', 'events', 'inventory', 'homework', 'videos', 'notifications']

async function checkCollections() {
  console.log('\n=== Firestore Database Check ===\n')

  for (const col of collections) {
    try {
      const q = query(collection(db, col), limit(5))
      const snapshot = await getDocs(q)

      if (snapshot.size > 0) {
        console.log(`📁 ${col}: ${snapshot.size}+ документа`)
        snapshot.forEach(doc => {
          const data = doc.data()
          const preview = data.firstName || data.name || data.email || data.title || doc.id
          console.log(`   - ${preview}`)
        })
      } else {
        console.log(`📁 ${col}: празна`)
      }
    } catch (e) {
      console.log(`📁 ${col}: грешка - ${e.message}`)
    }
  }

  console.log('\n=== Done ===\n')
  process.exit(0)
}

checkCollections()
