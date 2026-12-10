// The one binding this Worker's own code uses. (Flue generates and types its
// own Durable Object bindings.)
declare module 'cloudflare:workers' {
  export const env: {
    AI: {
      run(model: string, inputs: object, options?: { gateway?: { id: string } }): Promise<any>;
    };
  };
}
