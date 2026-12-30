// Shared by the KathaKar writer pages. Mirrors the Android app's
// StoryRepository.syncStoryChapterState so the web and the app agree:
//  - totalEpisodes = number of PUBLISHED chapters (drafts don't count)
//  - a story is visible to readers only while it has >= 1 published chapter:
//    DRAFT <-> PUBLISHED flips automatically
//  - UNPUBLISHED (writer hid it) and SUSPENDED (admin) are explicit choices and never flip
//  - lastChapterAt is set when a new chapter goes live (drives the app's "New chapter" badge)
async function syncStoryChapterState(db, storyId) {
  var uid = firebase.auth().currentUser.uid;
  var epSnap = await db.collection('episodes')
    .where('storyId', '==', storyId)
    .where('authorId', '==', uid)
    .get();
  var published = epSnap.docs.filter(function(d) { return d.data().status === 'PUBLISHED'; }).length;

  var ref  = db.collection('stories').doc(storyId);
  var snap = await ref.get();
  var data = snap.data() || {};
  var current = String(data.status || 'DRAFT').toUpperCase();
  // The rules don't let writers edit a suspended story at all
  if (current === 'SUSPENDED') return { published: published, status: current };

  var now = firebase.firestore.Timestamp.now();
  var updates = { totalEpisodes: published, updatedAt: now };
  if (published > (data.totalEpisodes || 0)) updates.lastChapterAt = now;
  if (current !== 'UNPUBLISHED') updates.status = published > 0 ? 'PUBLISHED' : 'DRAFT';
  await ref.update(updates);
  return { published: published, status: updates.status || current };
}

// Highest chapter number in the story + 1 (never the published count: drafts and deleted
// chapters made that repeat numbers)
async function nextChapterNumber(db, storyId) {
  var uid = firebase.auth().currentUser.uid;
  var epSnap = await db.collection('episodes')
    .where('storyId', '==', storyId)
    .where('authorId', '==', uid)
    .get();
  var max = 0;
  epSnap.docs.forEach(function(d) { var n = d.data().chapterNumber || 0; if (n > max) max = n; });
  return max + 1;
}
