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
        durationInFrames={1022}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          school: "SMK Negeri 01 Dukuhturi",
          music: "music.mp3",
          musicStart: 60.27,
        }}
      />
      <Folder name="Scenes">
        <Composition id="Hook" component={Hook} durationInFrames={135} fps={30} width={1080} height={1920} />
        <Composition id="Brand" component={Brand} durationInFrames={120} fps={30} width={1080} height={1920} />
        <Composition id="Order" component={Order} durationInFrames={195} fps={30} width={1080} height={1920} />
        <Composition id="Checkout" component={Checkout} durationInFrames={185} fps={30} width={1080} height={1920} />
        <Composition id="Pickup" component={Pickup} durationInFrames={180} fps={30} width={1080} height={1920} />
        <Composition id="Outlets" component={Outlets} durationInFrames={165} fps={30} width={1080} height={1920} />
        <Composition
          id="Outro"
          component={Outro}
          durationInFrames={150}
          fps={30}
          width={1080}
          height={1920}
          defaultProps={{ school: "SMK Negeri 01 Dukuhturi" }}
        />
      </Folder>
    </>
  );
};
