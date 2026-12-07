import i18next from "i18next";
import { getEmojiValue } from "~/services/mediaValue.ts";
import { homeCopy } from "./copy.ts";
import "./headerSides.css";

type LeftProps = {
  onBack?: () => void;
  leftImageUrl?: string;
  leftImageLoading?: boolean;
  hideLeftImagePlaceholder?: boolean;
  readOnly?: boolean;
  onPressLeftImage?: () => void;
};

export const BackButton = ({
  onBack,
  leftImageUrl,
  leftImageLoading,
  hideLeftImagePlaceholder,
  readOnly,
  onPressLeftImage,
}: LeftProps) => {
  const ImageControl = readOnly ? "span" : "button";
  const showImage = readOnly ? !!leftImageUrl : onPressLeftImage && (leftImageUrl || !hideLeftImagePlaceholder);
  return (
    <div className={`home-header-side${onBack ? " home-header-side-back" : ""}`}>
      {onBack ? (
        <button type="button" className="home-header-back" onClick={onBack}>
          {homeCopy.back}
        </button>
      ) : showImage ? (
        <ImageControl
          type={readOnly ? undefined : "button"}
          className={`home-header-image-button${leftImageUrl ? "" : " home-header-placeholder"}`}
          onClick={readOnly ? undefined : onPressLeftImage}
          disabled={readOnly ? undefined : leftImageLoading}
          aria-label={readOnly ? undefined : homeCopy.listImage}
        >
          <HeaderImage imageUrl={leftImageUrl} loading={leftImageLoading} />
        </ImageControl>
      ) : null}
    </div>
  );
};

function HeaderImage({ imageUrl, loading }: { imageUrl?: string; loading?: boolean }) {
  if (loading) return <span className="mdi mdi-loading mdi-spin" aria-hidden="true" />;
  if (!imageUrl) return <span className="mdi mdi-cloud-upload-outline" aria-hidden="true" />;
  return getEmojiValue(imageUrl) ?? <img src={imageUrl} alt="" className="home-header-avatar-image" />;
}

type AvatarProps = { email: string; imageUrl?: string; onProfile?: () => void };

export const AvatarButton = ({ email, imageUrl, onProfile }: AvatarProps) => (
  <div className="home-header-avatar-slot">
    <button type="button" className="home-header-avatar" onClick={onProfile} aria-label={i18next.t("profile.title")}>
      {getEmojiValue(imageUrl) ||
        (imageUrl ? (
          <img src={imageUrl} alt="" className="home-header-avatar-image" />
        ) : (
          <span className="home-header-initial">{email.trim()[0]?.toUpperCase() ?? homeCopy.avatarFallback}</span>
        ))}
    </button>
  </div>
);
