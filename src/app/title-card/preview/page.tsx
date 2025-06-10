import RedditTitleCardDisplay from '@/components/reddit/RedditTitleCardDisplay';

export default function TitleCardPreview({ searchParams }: { searchParams: any }) {
  const {
    username = 'reddit_user',
    postTitle = 'Reddit Post Title',
    upvotes = '0',
    comments = '0',
    cardWidth = 800,
    showProfilePic = 'true',
    profileColor = '#FF4500',
    showTrophies = 'true',
  } = searchParams || {};

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      background: '#f9fafb',
    }}>
      <RedditTitleCardDisplay
        username={username}
        postTitle={postTitle}
        upvotes={upvotes}
        comments={comments}
        cardWidth={Number(cardWidth)}
        showProfilePic={showProfilePic === 'true' || showProfilePic === true}
        profileColor={profileColor}
        showTrophies={showTrophies === 'true' || showTrophies === true}
      />
    </div>
  );
} 