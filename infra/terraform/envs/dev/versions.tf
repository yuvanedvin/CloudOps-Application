terraform {
  required_version = ">= 1.7.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  # Remote state is required for shared environments. Bootstrap the bucket and
  # lock table separately, then uncomment and configure this block.
  #
  # backend "s3" {
  #   bucket         = "cloudops-terraform-state"
  #   key            = "envs/dev/terraform.tfstate"
  #   region         = "ap-south-1"
  #   dynamodb_table = "cloudops-terraform-locks"
  #   encrypt        = true
  # }
}
