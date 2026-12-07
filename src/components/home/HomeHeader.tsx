import { useState } from "react";
import { AvatarButton, BackButton } from "./HeaderSides.tsx";
import { SpaceTitle, StackedTitle } from "./HeaderTitles.tsx";
import { HomeHeaderFrame } from "./HomeHeaderFrame.tsx";
import { SpaceSheet } from "./SpaceSheet.tsx";

type HeaderProps = {
  title: string;
  email: string;
  profileImageUrl?: string;
  leftImageUrl?: string;
  leftImageLoading?: boolean;
  hideLeftImagePlaceholder?: boolean;
  onBack?: () => void;
  onPressLeftImage?: () => void;
  onPressTitle?: () => void;
  onSpacePress?: () => void;
  onProfile?: () => void;
  useSpaceAsTitle?: boolean;
};

export const HomeHeader = ({
  title,
  email,
  profileImageUrl,
  leftImageUrl,
  leftImageLoading,
  hideLeftImagePlaceholder,
  onBack,
  onPressLeftImage,
  onPressTitle,
  onSpacePress,
  onProfile,
  useSpaceAsTitle,
}: HeaderProps) => {
  const [spaceSheetVisible, setSpaceSheetVisible] = useState(false);

  return (
    <>
      <HomeHeaderFrame
        left={
          <BackButton
            onBack={onBack}
            leftImageUrl={leftImageUrl}
            leftImageLoading={leftImageLoading}
            hideLeftImagePlaceholder={hideLeftImagePlaceholder}
            onPressLeftImage={onPressLeftImage}
          />
        }
        right={<AvatarButton email={email} imageUrl={profileImageUrl} onProfile={onProfile} />}
      >
        {useSpaceAsTitle ? (
          <SpaceTitle onPress={() => setSpaceSheetVisible(true)} />
        ) : (
          <StackedTitle title={title} onPress={onPressTitle} onSpacePress={onSpacePress} />
        )}
      </HomeHeaderFrame>
      <SpaceSheet visible={spaceSheetVisible} onClose={() => setSpaceSheetVisible(false)} />
    </>
  );
};
