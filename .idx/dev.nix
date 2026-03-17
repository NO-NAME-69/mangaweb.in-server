{ pkgs, ... }: {
  # Which nixpkgs channel to use.
  channel = "stable-23.11"; # or "unstable"

  # Use https://search.nixos.org/packages to find packages
  packages = [
    pkgs.nodejs_20
    pkgs.mariadb
  ];

  # Sets environment variables in the workspace
  env = {
    # You can set this to your specific manga directory if needed
    # SUWAYOMI_DIR = "/home/user/manga"; 
  };

  idx = {
    # Search for the extensions you want on https://open-vsx.org/ and use "publisher.id"
    extensions = [
      "rangav.vscode-thunder-client"
    ];

    # Enable previews
    previews = {
      enable = true;
      previews = {
        web = {
          command = ["npm", "run", "dev", "--", "--port", "$PORT", "--host", "0.0.0.0"];
          manager = "web";
        };
        server = {
          command = ["npm", "run", "server"];
          manager = "web";
          env = {
            PORT = "3000";
          };
        };
      };
    };

    # Workspace lifecycle hooks
    workspace = {
      # Runs when a workspace is first created
      onCreate = {
        # Check if we should npm install. Ideally we do it here.
        npm-install = "npm install";
        
        # Setup database if needed (optional, just as an example)
        # setup-db = "mysql_install_db --datadir=data";
      };
      # Runs when validity of workspace is checked (every start)
      onStart = {
        # Ensure database service is running if we were using a system service, 
        # but in IDX dev.nix for mariadb we usually need to start it manually or via services.mysql
      };
    };
  };
  
  # Enable MySQL service
  services.mysql = {
    enable = true;
    package = pkgs.mariadb;
  };
}
