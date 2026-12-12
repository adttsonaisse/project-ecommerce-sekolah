import { Composition, Folder } from "remotion";
import { Brand } from "./scenes/Brand";
import { Checkout } from "./scenes/Checkout";
import { Hook } from "./scenes/Hook";
import { Order } from "./scenes/Order";
import { Outlets } from "./scenes/Outlets";
import { Outro } from "./scenes/Outro";
import { Pickup } from "./scenes/Pickup";
import { SmeCartLaunch } from "./SmeCartLaunch";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SmeCartLaunch"
        component={SmeCartLaunch}
        durationInFrames={666}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          school: "SMK Negeri 01 Dukuhturi",
          music: "music.mp3",
          musicStart: 61.67,
        }}
      />
      <Folder name="Scenes">
        <Composition id="Hook" component={Hook} durationInFrames={87} fps={30} width={1080} height={1920} />
        <Composition id="Brand" component={Brand} durationInFrames={87} fps={30} width={1080} height={1920} />
        <Composition id="Order" component={Order} durationInFrames={132} fps={30} width={1080} height={1920} />
        <Composition id="Checkout" component={Checkout} durationInFrames={117} fps={30} width={1080} height={1920} />
        <Composition id="Pickup" component={Pickup} durationInFrames={117} fps={30} width={1080} height={1920} />
        <Composition id="Outlets" component={Outlets} durationInFrames={102} fps={30} width={1080} height={1920} />
        <Composition
          id="Outro"
          component={Outro}
          durationInFrames={96}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ school: "SMK Negeri 01 Dukuhturi" }}
        />
      </Folder>
    </>
  );
};
