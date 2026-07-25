// User-facing release notes, newest first.
// Add a new entry at the top when shipping something users can notice.
// `id` drives the "unread" indicator: readers who already opened the page see
// the dot return only when the topmost id changes. So when adding a change to
// an entry that already shipped, bump that entry's id as well.
export const CHANGELOG = [
  {
    id: '2026-07-25-zoom',
    date: 'July 25, 2026',
    changes: [
      {
        type: 'new',
        title: 'Zoom in while cropping',
        body: 'Ratio Crop now has a zoom slider per photo, so you can crop in tighter than the ratio alone allows. Drag the photo to choose which part stays in frame.',
      },
      {
        type: 'new',
        title: 'Export size warnings',
        body: 'Every crop shows the pixel size it will export at, and warns you when zooming has taken a photo under the 1080px Instagram renders at.',
      },
      {
        type: 'improved',
        title: 'Single photo downloads as a plain JPEG',
        body: 'Cropping just one photo no longer hands you a ZIP with one file in it — you get the JPEG straight away.',
      },
    ],
  },
  {
    id: '2026-05-10',
    date: 'May 10, 2026',
    changes: [
      {
        type: 'new',
        title: 'Your settings are remembered',
        body: 'The tab you used last, your chosen ratio, and the peek amount are restored the next time you open InstAssist.',
      },
      {
        type: 'improved',
        title: 'Smaller downloads',
        body: 'Exports are saved at a slightly lighter JPEG quality — visually identical, noticeably smaller files.',
      },
      {
        type: 'fixed',
        title: 'Splitter and Peek Carousel glitches',
        body: 'Fixed four issues, including previews that could stay stale after changing an image.',
      },
    ],
  },
  {
    id: '2026-04-04',
    date: 'April 4, 2026',
    changes: [
      {
        type: 'new',
        title: 'Ratio Crop',
        body: 'Drop in any number of photos and crop them all to 1:1, 1.91:1, or 4:5 at once. Click a photo to drag its crop into place.',
      },
    ],
  },
  {
    id: '2026-03-09',
    date: 'March 9, 2026',
    changes: [
      {
        type: 'improved',
        title: 'Subtler default peek',
        body: 'The Peek Carousel now starts at a 5% offset instead of 10%, which reads better in the Instagram feed.',
      },
      {
        type: 'fixed',
        title: 'Memory usage with many photos',
        body: 'Photos are released properly when you remove them, so long sessions stay light.',
      },
    ],
  },
  {
    id: '2026-02-15',
    date: 'February 15, 2026',
    changes: [
      {
        type: 'new',
        title: 'Peek Carousel',
        body: 'Build a carousel where each slide shows a sliver of the next one. Reorder slides by dragging, and set a focal point per photo.',
      },
      {
        type: 'new',
        title: 'InstAssist is live',
        body: 'Split a landscape or panoramic photo into a seamless carousel — entirely in your browser, nothing uploaded anywhere.',
      },
    ],
  },
];

export const LATEST_CHANGELOG_ID = CHANGELOG[0].id;

const SEEN_KEY = 'changelog-seen-id';

export function hasUnreadChangelog() {
  return localStorage.getItem(SEEN_KEY) !== LATEST_CHANGELOG_ID;
}

export function markChangelogSeen() {
  localStorage.setItem(SEEN_KEY, LATEST_CHANGELOG_ID);
}
