// ============================================
// RYLVO - Audio Upload API Route
// Uploads audio to Firebase Storage
// ============================================

import { NextRequest, NextResponse } from 'next/server';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';

// Initialize Firebase Admin SDK (server-side)
function getFirebaseAdmin() {
  if (getApps().length === 0) {
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
    
    console.log('[Audio Upload] Initializing Firebase Admin...');
    console.log('[Audio Upload] Project ID:', projectId);
    console.log('[Audio Upload] Storage Bucket:', storageBucket);
    
    if (!projectId || !storageBucket) {
      throw new Error('Firebase project ID or storage bucket not configured');
    }

    // Try to use service account if available
    const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
    
    if (serviceAccount) {
      console.log('[Audio Upload] Using service account credentials');
      try {
        const credentials = JSON.parse(serviceAccount);
        initializeApp({
          credential: cert(credentials),
          storageBucket,
        });
        console.log('[Audio Upload] Firebase Admin initialized with service account');
      } catch (parseErr) {
        console.error('[Audio Upload] Failed to parse service account:', parseErr);
        throw new Error('Invalid FIREBASE_SERVICE_ACCOUNT_KEY format');
      }
    } else {
      console.log('[Audio Upload] No service account found, using default credentials');
      // This will likely fail without proper credentials
      initializeApp({
        projectId,
        storageBucket,
      });
    }
  }
  
  return getStorage();
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, courseId, sectionId, audioBase64 } = body;

    if (!userId || !courseId || !sectionId || !audioBase64) {
      return NextResponse.json(
        { error: 'Missing required fields: userId, courseId, sectionId, audioBase64' },
        { status: 400 }
      );
    }

    const storage = getFirebaseAdmin();
    const bucket = storage.bucket();
    
    // Create file path
    const fileName = `${sectionId}-${Date.now()}.mp3`;
    const filePath = `users/${userId}/courses/${courseId}/audio/${fileName}`;
    const file = bucket.file(filePath);

    // Convert base64 to buffer
    const audioBuffer = Buffer.from(audioBase64, 'base64');

    // Upload to Firebase Storage
    await file.save(audioBuffer, {
      metadata: {
        contentType: 'audio/mpeg',
      },
    });

    // Make the file publicly accessible
    await file.makePublic();

    // Get the public URL
    const publicUrl = `https://storage.googleapis.com/${bucket.name}/${filePath}`;

    console.log('[Audio Upload] Uploaded to:', publicUrl);

    return NextResponse.json({
      success: true,
      audioUrl: publicUrl,
    });
  } catch (error) {
    console.error('[Audio Upload] Error:', error);
    return NextResponse.json(
      { error: 'Failed to upload audio', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
