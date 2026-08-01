# Single-node KRaft-mode broker, same as infra/docker-compose.yml — the
# event bus every service publishes/subscribes through asynchronously
# instead of calling each other directly (Section 3, "Event bus").

resource "kubernetes_deployment_v1" "kafka" {
  metadata {
    name      = "kafka"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
    labels    = { app = "kafka" }
  }

  spec {
    replicas = 1
    selector {
      match_labels = { app = "kafka" }
    }
    template {
      metadata {
        labels = { app = "kafka" }
      }
      spec {
        container {
          name  = "kafka"
          image = "apache/kafka:3.7.0"
          port {
            container_port = 9092
          }
          env {
            name  = "KAFKA_NODE_ID"
            value = "0"
          }
          env {
            name  = "KAFKA_PROCESS_ROLES"
            value = "controller,broker"
          }
          env {
            name  = "KAFKA_LISTENERS"
            value = "PLAINTEXT://:9092,CONTROLLER://:9093"
          }
          env {
            name  = "KAFKA_ADVERTISED_LISTENERS"
            value = "PLAINTEXT://kafka:9092"
          }
          env {
            name  = "KAFKA_CONTROLLER_LISTENER_NAMES"
            value = "CONTROLLER"
          }
          env {
            name  = "KAFKA_CONTROLLER_QUORUM_VOTERS"
            value = "0@kafka:9093"
          }
          env {
            name  = "KAFKA_LISTENER_SECURITY_PROTOCOL_MAP"
            value = "PLAINTEXT:PLAINTEXT,CONTROLLER:PLAINTEXT"
          }
          env {
            name  = "KAFKA_INTER_BROKER_LISTENER_NAME"
            value = "PLAINTEXT"
          }
          env {
            name  = "KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR"
            value = "1"
          }
          readiness_probe {
            exec {
              command = ["/opt/kafka/bin/kafka-topics.sh", "--bootstrap-server", "localhost:9092", "--list"]
            }
            initial_delay_seconds = 15
            period_seconds        = 10
            timeout_seconds       = 10 # default 1s isn't enough for this script's JVM startup
            failure_threshold     = 15
          }
        }
      }
    }
  }
}

resource "kubernetes_service_v1" "kafka" {
  metadata {
    name      = "kafka"
    namespace = kubernetes_namespace_v1.trustledger.metadata[0].name
  }
  spec {
    selector = { app = "kafka" }
    # A Service only routes to pods that already pass their readiness probe —
    # but this single-node broker must reach itself at kafka:9093 to
    # register with its own KRaft controller *before* it can ever become
    # ready. Without this, the Service has zero endpoints during that
    # bootstrap window and the broker can never get past registration.
    publish_not_ready_addresses = true
    port {
      name        = "client"
      port        = 9092
      target_port = 9092
    }
    # The KRaft controller quorum voter ("0@kafka:9093" in KAFKA_CONTROLLER_QUORUM_VOTERS
    # below) connects to this Service's ClusterIP, not directly to the pod —
    # without this port the broker can never register with its own
    # controller and crash-loops forever trying.
    port {
      name        = "controller"
      port        = 9093
      target_port = 9093
    }
  }
}
