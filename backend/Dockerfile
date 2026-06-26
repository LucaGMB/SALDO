# ---- Build stage ----
# eclipse-temurin Ubuntu images have multi-arch support (amd64 + arm64)
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /build

# Resolve dependencies first for layer caching
COPY pom.xml .
RUN mvn dependency:go-offline -q

# Compile and package
COPY src ./src
RUN mvn package -q -DskipTests

# ---- Runtime stage ----
FROM eclipse-temurin:17-jre-jammy AS runtime
WORKDIR /app

# Non-root user
RUN groupadd -r saldo && useradd -r -g saldo saldo

# Copy the fat jar from the build stage
COPY --from=build /build/target/*.jar app.jar

# Health check against the actuator endpoint (exposed publicly in SecurityConfig)
HEALTHCHECK --interval=30s --timeout=10s --start-period=90s --retries=3 \
  CMD wget -qO- http://localhost:8080/actuator/health || exit 1

EXPOSE 8080

USER saldo

# Container-aware JVM flags:
#   UseContainerSupport   – read cgroup memory/CPU limits instead of host values
#   MaxRAMPercentage=75   – cap heap at 75% of the container memory limit
#   urandom               – faster SecureRandom (avoids /dev/random blocking)
ENTRYPOINT ["java", \
  "-XX:+UseContainerSupport", \
  "-XX:MaxRAMPercentage=75.0", \
  "-Djava.security.egd=file:/dev/./urandom", \
  "-jar", "app.jar"]
